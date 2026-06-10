// metro.config.cjs
const { getDefaultConfig } = require("@expo/metro-config");

module.exports = (() => {
  const config = getDefaultConfig(__dirname);

  // Make sure we don’t wipe out the defaults
  config.resolver.sourceExts = [
    ...config.resolver.sourceExts,
    "cjs", // only add what's missing
  ];

  return config;
})();
