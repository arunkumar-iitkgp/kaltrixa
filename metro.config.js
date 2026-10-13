// Learn more: https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// Expo enables Metro's worker threads by default, but Node 26 rejects the
// Worker options Metro passes (ERR_WORKER_INIT_FAILED / EINVAL). Falling back
// to child-process workers keeps bundling working on this Node version.
config.transformer = {
  ...config.transformer,
  unstable_workerThreads: false,
}

module.exports = config
