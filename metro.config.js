// Learn more: https://docs.expo.dev/guides/customizing-metro/
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Keep Metro's cache in the project instead of the system temp folder, which macOS purges after a
// few days without use. A purged cache turns a ~2s web build into a ~15s one.
const [defaultCacheStore] = config.cacheStores;
config.cacheStores = [
  new defaultCacheStore.constructor({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
];

// expo-sqlite runs through a WebAssembly build of SQLite on web.
config.resolver.assetExts.push('wasm');

// COEP and COOP headers let the dev server use SharedArrayBuffer, which expo-sqlite needs on web.
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
