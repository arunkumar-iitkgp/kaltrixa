/** Google Play product IDs and display fallbacks for Pro purchases. */

export const PRODUCT_IDS = {
  monthly: 'monthly_pro_499',
  lifetime: 'lifetime_pro_1499',
}

export const FALLBACK_PRICES = {
  monthly: '₹499 / month',
  lifetime: '₹1,499 one time',
}

export const isProProductId = (productId) =>
  productId === PRODUCT_IDS.monthly || productId === PRODUCT_IDS.lifetime
