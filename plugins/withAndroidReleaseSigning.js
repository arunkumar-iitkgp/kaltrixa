/**
 * Android release signing config plugin for Expo prebuild.
 *
 * Reads signing values from environment variables at Gradle build time, so no
 * keystore path or password is stored in the generated Android project.
 * Falls back to the debug config for local builds without signing variables.
 */
const { withAppBuildGradle } = require('expo/config-plugins')

const DEBUG_SIGNING_BLOCK = `        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`

const RELEASE_SIGNING_BLOCK = `        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            def releaseKeystore = System.getenv("ANDROID_KEYSTORE_FILE")
            if (releaseKeystore) {
                storeFile file(releaseKeystore)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }
    }`

const DEBUG_RELEASE_SIGNING = `            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug`

const RELEASE_SIGNING = `            signingConfig signingConfigs.release`

module.exports = function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') {
      throw new Error('withAndroidReleaseSigning only supports Groovy build.gradle files')
    }

    let contents = config.modResults.contents

    if (!contents.includes('signingConfigs.release')) {
      if (!contents.includes(DEBUG_SIGNING_BLOCK)) {
        throw new Error('Could not find the default debug signing config in build.gradle')
      }
      contents = contents.replace(DEBUG_SIGNING_BLOCK, RELEASE_SIGNING_BLOCK)
    }

    if (!contents.includes('signingConfig signingConfigs.release')) {
      if (!contents.includes(DEBUG_RELEASE_SIGNING)) {
        throw new Error('Could not find the default release signing config in build.gradle')
      }
      contents = contents.replace(DEBUG_RELEASE_SIGNING, RELEASE_SIGNING)
    }

    config.modResults.contents = contents
    return config
  })
}
