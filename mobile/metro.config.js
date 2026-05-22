const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

// Watch monorepo root so hoisted `expo` + workspace packages resolve consistently.
config.watchFolders = [workspaceRoot];

// Prefer this app’s `node_modules` (correct RN 0.81.x) before repo-root hoists.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Do NOT set disableHierarchicalLookup — Expo ships deps like expo-asset under
// node_modules/expo/node_modules/**; disabling hierarchical lookup breaks those imports.

config.resolver.extraNodeModules = {
  react: path.resolve(projectRoot, 'node_modules/react'),
  'react-native': path.resolve(projectRoot, 'node_modules/react-native'),
};

module.exports = config;
