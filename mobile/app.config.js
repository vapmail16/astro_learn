const APP_VERSION = require('./package.json').version;

function getUsesCleartextTraffic(easBuildProfile) {
  if (!easBuildProfile || easBuildProfile === 'development') {
    return true;
  }
  return false;
}

function isLocalhostLike(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url);
}

function isHttpsUrl(url) {
  return /^https:\/\//i.test(url);
}

module.exports = () => {
  const easBuildProfile = process.env.EAS_BUILD_PROFILE;
  const apiUrl = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').trim();
  const usesCleartextTraffic = getUsesCleartextTraffic(easBuildProfile);
  const easProjectId = process.env.EAS_PROJECT_ID;

  if (easBuildProfile === 'production') {
    if (isLocalhostLike(apiUrl) || !isHttpsUrl(apiUrl)) {
      throw new Error(
        'Production EAS build requires EXPO_PUBLIC_API_URL to be an HTTPS backend URL (non-localhost).'
      );
    }
  }

  return {
    expo: {
      name: 'Astro Learn',
      slug: 'astro-learn',
      scheme: 'astrolearn',
      version: APP_VERSION,
      orientation: 'portrait',
      icon: './assets/icon.png',
      userInterfaceStyle: 'light',
      splash: {
        image: './assets/splash.png',
        resizeMode: 'contain',
        backgroundColor: '#ffffff',
      },
      assetBundlePatterns: ['**/*'],
      runtimeVersion: {
        policy: 'appVersion',
      },
      ios: {
        supportsTablet: true,
        bundleIdentifier: 'com.astrolearn.app',
        infoPlist: {
          NSAppTransportSecurity: {
            NSAllowsLocalNetworking: true,
          },
        },
      },
      android: {
        adaptiveIcon: {
          foregroundImage: './assets/adaptive-icon.png',
          backgroundColor: '#ffffff',
        },
        package: 'com.astrolearn.app',
        versionCode: Number.parseInt(process.env.ANDROID_VERSION_CODE || '1', 10),
        usesCleartextTraffic,
        blockedPermissions: ['android.permission.RECORD_AUDIO'],
      },
      web: {
        favicon: './assets/favicon.png',
      },
      extra: {
        apiUrl,
        eas: easProjectId
          ? {
              projectId: easProjectId,
            }
          : undefined,
      },
      plugins: [
        'expo-secure-store',
        [
          'expo-image-picker',
          {
            photosPermission: 'Allow Astro Learn to attach images to study notes.',
          },
        ],
      ],
      experiments: {
        // Metro autolinking keeps monorepo module resolution stable.
        autolinkingModuleResolution: true,
      },
    },
  };
};
