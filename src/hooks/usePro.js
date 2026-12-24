import { useCallback, useEffect, useRef, useState } from 'react'
import {
  IAP_SUPPORTED,
  acknowledgePurchase,
  endStore,
  fetchProProducts,
  getAvailableProPurchases,
  initStore,
  isUserCancelled,
  requestLifetime,
  requestMonthly,
  subscribePurchases,
} from '../lib/iap'
import { PRODUCT_IDS } from '../lib/products.js'
import { isAllowlistedEmail, isTrialActive, trialEndsAt } from '../lib/access.js'
import { verifyPurchaseOnServer } from '../lib/purchaseApi.js'
import { loadState, savePro } from '../lib/storage.js'

const EMPTY_PRODUCTS = { monthly: null, lifetime: null }

/** Only show a saved entitlement when it belongs to this user and is still valid. */
function cachedEntitlement(uid) {
  const pro = loadState().pro
  if (!uid || !pro?.active || pro.uid !== uid) return null
  if (pro.plan !== 'lifetime' && pro.expiresAt && Date.parse(pro.expiresAt) <= Date.now()) return null
  return pro
}

function messageFor(error) {
  const code = error?.code
  if (code === 'functions/unauthenticated') return 'Sign in again to verify this purchase.'
  if (code === 'functions/not-found') return 'Purchase verification is not set up yet.'
  if (code === 'functions/unavailable' || code === 'functions/internal' || code === 'functions/deadline-exceeded') {
    return 'Could not reach the verification service. Try again.'
  }
  if (code === 'functions/invalid-argument' || code === 'functions/failed-precondition' || code === 'functions/permission-denied') {
    return error?.message || 'This purchase could not be verified.'
  }
  if (code === 'E_BILLING_UNAVAILABLE') return 'Google Play billing is not available on this device.'
  if (code === 'E_ITEM_UNAVAILABLE') return 'This Pro plan is not available in Google Play yet.'
  if (code === 'E_NETWORK_ERROR' || code === 'E_SERVICE_ERROR') {
    return 'Google Play could not be reached. Check your connection and try again.'
  }
  if (code === 'E_ALREADY_OWNED') return 'This Google account already owns this plan. Use Restore purchases.'
  if (code === 'E_DEVELOPER_ERROR') return 'Google Play rejected the purchase request. Check the Play Console setup.'
  return error?.message || 'Something went wrong. Try again.'
}

export default function usePro(user) {
  const uid = user?.uid ?? null
  const [entitlement, setEntitlement] = useState(() => loadState().pro ?? null)
  const [products, setProducts] = useState(EMPTY_PRODUCTS)
  const [status, setStatus] = useState(IAP_SUPPORTED ? 'loading' : 'unavailable')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const uidRef = useRef(uid)
  const busyRef = useRef(null)
  const processedRef = useRef(new Set())

  const verifyAndFinish = useCallback(async (purchase, expectedUid) => {
    const purchaseToken = purchase?.purchaseToken
    if (!purchaseToken) throw new Error('Google Play did not return a purchase token.')

    const result = await verifyPurchaseOnServer({
      productId: purchase.productId,
      purchaseToken,
    })
    if (!result?.valid) throw new Error('Google Play could not verify this purchase.')
    if (!result.active) return { active: false, acknowledged: false }

    const plan =
      result.plan === 'monthly' || result.plan === 'lifetime'
        ? result.plan
        : purchase.productId === PRODUCT_IDS.monthly
          ? 'monthly'
          : 'lifetime'

    if (uidRef.current === expectedUid) {
      setEntitlement(
        savePro({
          active: true,
          plan,
          productId: purchase.productId,
          expiresAt: result.expiresAt ?? null,
          uid: expectedUid,
        }),
      )
    }

    let acknowledged = true
    try {
      await acknowledgePurchase(purchase)
    } catch {
      acknowledged = false
    }

    return { active: true, acknowledged, plan, expiresAt: result.expiresAt ?? null }
  }, [])

  useEffect(() => {
    const sessionUid = uid
    uidRef.current = uid
    busyRef.current = null
    processedRef.current = new Set()

    if (!IAP_SUPPORTED || !uid) return undefined

    let cancelled = false
    let unsubscribe = () => {}

    const handlePurchase = async (purchase) => {
      if (!purchase || !purchase.productId) return
      if (purchase.productId !== PRODUCT_IDS.monthly && purchase.productId !== PRODUCT_IDS.lifetime) return

      const purchaseToken = purchase.purchaseToken
      if (!purchaseToken) {
        if (uidRef.current !== sessionUid) return
        busyRef.current = null
        setBusy(null)
        setError('Google Play did not return a purchase token. Try Restore purchases.')
        return
      }

      if (purchase.purchaseState === 'pending') {
        if (uidRef.current !== sessionUid) return
        busyRef.current = null
        setBusy(null)
        setNotice('Payment is pending. Pro will activate after Google Play confirms it.')
        return
      }

      if (purchase.purchaseState !== 'purchased') {
        if (uidRef.current !== sessionUid) return
        busyRef.current = null
        setBusy(null)
        setError('This purchase was not completed.')
        return
      }

      if (processedRef.current.has(purchaseToken)) {
        if (uidRef.current === sessionUid) {
          busyRef.current = null
          setBusy(null)
        }
        return
      }

      processedRef.current.add(purchaseToken)
      busyRef.current = 'verify'
      if (uidRef.current === sessionUid) setBusy('verify')

      try {
        const outcome = await verifyAndFinish(purchase, sessionUid)
        if (uidRef.current !== sessionUid) return
        if (!outcome.active) {
          processedRef.current.delete(purchaseToken)
          setError('This purchase is not active yet. Try Restore purchases in a moment.')
          return
        }
        setError('')
        setNotice(
          outcome.acknowledged
            ? 'Pro is active. Thank you!'
            : 'Pro is active, but Google Play did not confirm it. Use Restore purchases to try again.',
        )
      } catch (err) {
        processedRef.current.delete(purchaseToken)
        if (uidRef.current === sessionUid) setError(messageFor(err))
      } finally {
        if (uidRef.current === sessionUid) {
          busyRef.current = null
          setBusy(null)
        }
      }
    }

    const handlePurchaseError = (err) => {
      if (uidRef.current !== sessionUid) return
      busyRef.current = null
      setBusy(null)
      if (isUserCancelled(err)) return
      setError(messageFor(err))
    }

    async function restoreSilently() {
      try {
        const purchases = await getAvailableProPurchases()
        if (cancelled) return
        const relevant = (purchases ?? [])
          .filter((purchase) => purchase.purchaseState === 'purchased' && purchase.purchaseToken)
          .sort(
            (a, b) =>
              Number(b.productId === PRODUCT_IDS.lifetime) - Number(a.productId === PRODUCT_IDS.lifetime),
          )
        for (const purchase of relevant) {
          if (cancelled) return
          const outcome = await verifyAndFinish(purchase, sessionUid)
          if (outcome?.active) return
        }
      } catch {
        /* offline or not configured yet — keep any cached entitlement */
      }
    }

    ;(async () => {
      setEntitlement(cachedEntitlement(uid))
      setProducts(EMPTY_PRODUCTS)
      setBusy(null)
      setError('')
      setNotice('')
      setStatus('loading')
      try {
        await initStore()
        if (cancelled) return
        unsubscribe = subscribePurchases({ onPurchase: handlePurchase, onError: handlePurchaseError })
        const fetched = await fetchProProducts()
        if (cancelled) return
        setProducts(fetched)
        setStatus(fetched.monthly || fetched.lifetime ? 'ready' : 'unavailable')
        if (fetched.monthly || fetched.lifetime) restoreSilently()
      } catch (err) {
        if (cancelled) return
        setStatus('unavailable')
        setError(messageFor(err))
      }
    })()

    return () => {
      cancelled = true
      unsubscribe()
      if (uidRef.current === sessionUid) uidRef.current = null
      endStore().catch(() => {})
    }
  }, [uid, verifyAndFinish])

  const startPurchase = useCallback(
    async (kind) => {
      const expectedUid = uidRef.current
      if (!expectedUid || busyRef.current || !IAP_SUPPORTED) return
      if (status !== 'ready') {
        setError('Google Play is not ready yet. Try again in a moment.')
        return
      }

      const product = kind === 'monthly' ? products.monthly : products.lifetime
      if (!product) {
        setError('This Pro plan is not available in Google Play yet.')
        return
      }
      if (kind === 'monthly' && !product.offerToken) {
        setError('The monthly plan has no Google Play offer yet.')
        return
      }

      setError('')
      setNotice('')
      busyRef.current = kind
      setBusy(kind)
      try {
        if (kind === 'monthly') await requestMonthly(product.offerToken)
        else await requestLifetime()
      } catch (err) {
        if (expectedUid !== uidRef.current) return
        busyRef.current = null
        setBusy(null)
        if (isUserCancelled(err)) return
        setError(messageFor(err))
      }
    },
    [status, products.monthly, products.lifetime],
  )

  const buyMonthly = useCallback(() => startPurchase('monthly'), [startPurchase])
  const buyLifetime = useCallback(() => startPurchase('lifetime'), [startPurchase])

  const restore = useCallback(async () => {
    const expectedUid = uidRef.current
    if (!expectedUid || busyRef.current || !IAP_SUPPORTED) return

    setError('')
    setNotice('')
    busyRef.current = 'restore'
    setBusy('restore')
    try {
      const purchases = await getAvailableProPurchases()
      const relevant = (purchases ?? [])
        .filter((purchase) => purchase.purchaseState === 'purchased' && purchase.purchaseToken)
        .sort(
          (a, b) =>
            Number(b.productId === PRODUCT_IDS.lifetime) - Number(a.productId === PRODUCT_IDS.lifetime),
        )

      let outcome = null
      for (const purchase of relevant) {
        const result = await verifyAndFinish(purchase, expectedUid)
        if (result?.active) {
          outcome = result
          break
        }
      }
      if (expectedUid !== uidRef.current) return

      if (outcome) {
        setNotice(
          outcome.acknowledged
            ? 'Pro restored.'
            : 'Pro restored, but Google Play did not confirm it yet. Try Restore purchases again.',
        )
      } else {
        setEntitlement(
          savePro({ active: false, plan: null, productId: null, expiresAt: null, uid: expectedUid }),
        )
        setNotice('No active Pro purchase was found for this Google account.')
      }
    } catch (err) {
      if (expectedUid === uidRef.current) setError(messageFor(err))
    } finally {
      if (expectedUid === uidRef.current) {
        busyRef.current = null
        setBusy(null)
      }
    }
  }, [verifyAndFinish])

  const paidEntitlement = entitlement?.active && entitlement.uid === uid ? entitlement : null
  const allowlisted = isAllowlistedEmail(user?.email)
  const createdAt = user?.createdAt ?? user?.creationTime ?? user?.metadata?.creationTime ?? null
  const trialActive = isTrialActive(createdAt)
  const trialEnd = trialEndsAt(createdAt)
  const hasAccess = Boolean(uid) && (allowlisted || trialActive || Boolean(paidEntitlement))
  const resolvedEntitlement =
    paidEntitlement ??
    (hasAccess
      ? {
          active: true,
          plan: allowlisted ? 'allowlisted' : 'trial',
          productId: null,
          expiresAt: trialEnd ? new Date(trialEnd).toISOString() : null,
          uid,
        }
      : null)

  return {
    supported: IAP_SUPPORTED,
    status,
    products,
    busy,
    error,
    notice,
    entitlement: resolvedEntitlement,
    active: hasAccess,
    buyMonthly,
    buyLifetime,
    restore,
  }
}
