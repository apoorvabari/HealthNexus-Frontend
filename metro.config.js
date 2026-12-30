const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Add 'cjs' to sourceExts so Firebase JS SDK (.cjs files) can be resolved properly by Metro
if (!config.resolver.sourceExts.includes('cjs')) {
  config.resolver.sourceExts.push('cjs');
}

// Globally redirect @react-native-picker/picker to ContainedPicker so every current
// and future dropdown across all portals stays cleanly inside screen/modal bounds.
const containedPickerPath = path.resolve(
  __dirname,
  'src/components/ui/ContainedPicker.tsx',
);
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@react-native-picker/picker') {
    return {
      filePath: containedPickerPath,
      type: 'sourceFile',
    };
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
