import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const v1Dir = join(root, '.cloudflare', 'output', 'v1');
const workerDir = join(v1Dir, 'workers', 'default');
const bundleDir = join(workerDir, 'bundle');

mkdirSync(bundleDir, { recursive: true });

writeFileSync(
  join(v1Dir, 'config.json'),
  JSON.stringify({
    producer: { name: 'cf', version: '1.3.0' },
    buildContext: { isPreview: false },
  })
);

writeFileSync(
  join(workerDir, 'worker.config.json'),
  JSON.stringify(
    {
      name: 'compotrade-keepalive',
      compatibilityDate: '2026-12-22',
      compatibilityFlags: ['nodejs_compat'],
      workersDev: true,
      observability: {
        enabled: true,
        logs: { enabled: true },
        traces: { enabled: true, headSamplingRate: 0.05 },
      },
      triggers: [{ type: 'scheduled', schedule: '0 9 */3 * *' }],
      manifest: {
        type: 'complete',
        mainModule: 'index.js',
        modules: {
          'index.js': { type: 'esm' },
        },
      },
    },
    null,
    2
  )
);

copyFileSync(join(root, 'index.js'), join(bundleDir, 'index.js'));
console.log('Prepared prebuilt Build Output for compotrade-keepalive');
