import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sportsevolution.app',
  appName: 'Sports Evolution 3D',
  webDir: 'dist',
  ios: { contentInset: 'never' },
  android: { backgroundColor: '#1b2a4a' },
};

export default config;
