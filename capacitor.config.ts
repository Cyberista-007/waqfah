import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.waqfah.app',
  appName: 'وقفة',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#113C2E',
    allowMixedContent: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
