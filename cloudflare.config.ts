import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'compotrade-portal',
    compatibilityDate: '2026-12-22',
    workersDev: true,
    assets: {
      notFoundHandling: 'single-page-application',
      htmlHandling: 'auto-trailing-slash',
    },
  },
});
