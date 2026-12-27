import fs from 'node:fs/promises';
import path from 'node:path';

const roots = ['client/src', 'server/src', 'scripts'];
const extensions = new Set(['.css', '.js', '.mjs', '.ts', '.tsx']);
const mojibake = /[\u00c3\u00c2\u00e2\u00f0\ufffd]/u;

async function filesUnder(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesUnder(target)));
    else if (extensions.has(path.extname(entry.name))) files.push(target);
  }
  return files;
}

const files = (await Promise.all(roots.map((root) => filesUnder(root)))).flat();
const failures = [];
for (const file of files) {
  const text = await fs.readFile(file, 'utf8');
  if (mojibake.test(text)) failures.push(file);
}
if (failures.length) {
  console.error(`Unexpected mojibake markers found in: ${failures.join(', ')}`);
  process.exitCode = 1;
} else {
  console.log(`UTF-8 source check passed for ${files.length} source files.`);
}
