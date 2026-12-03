import { verifyPreparedAssets } from './verify-prepared-assets.mjs';
import { compressCad } from './compress-cad.mjs';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'dist');
await mkdir(output, { recursive: true });
const revision = (process.env.GITHUB_SHA || 'preview').slice(0, 12);
await verifyPreparedAssets();
await compressCad();
// Publish only browser assets. SSH code and local configuration stay out.
await cp(resolve(root, 'public'), resolve(output, revision), { recursive: true });
for (const entry of ['index.html', 'detector.html', 'investigate.html', 'scintillation.html', 'learn.html', 'network.html', 'assembly.html', 'assembly-classic.html', 'probe.html']) {
  const source = (await readFile(resolve(root, 'public', entry), 'utf8'))
    .replace('<html lang="en">', '<html lang="en" data-feed="simulation">')
    .replace('</head>', '  <script type="module" src="./site-navigation.js"></script>\n</head>');
  // Version assets independently from page navigation. Module scripts defer until
  // the page is parsed, so every navigation link is updated before interaction.
  await writeFile(resolve(output, revision, entry), source);
  await writeFile(resolve(output, entry),
    source.replace('<head>', `<head>\n  <base href="./${revision}/">`));
}
await writeFile(resolve(output, '.nojekyll'), '');
console.log('Static simulation ready in dist/');
