// Builds demo/index.html as a single self-contained file: the core from
// src/index.js is inlined (export keywords stripped) so the demo works by
// simply opening the file, with no server and no network.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const core = readFileSync(join(root, 'src/index.js'), 'utf8')
  .replace(/^export default AgentFace;$/m, '')
  .replace(/^export /gm, '');

const template = readFileSync(join(root, 'demo/template.html'), 'utf8');
if (!template.includes('/*__CORE__*/')) {
  throw new Error('demo/template.html is missing the /*__CORE__*/ placeholder');
}
writeFileSync(join(root, 'demo/index.html'), template.replace('/*__CORE__*/', core));
console.log('demo/index.html built');
