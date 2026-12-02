#!/usr/bin/env node
/**
 * Lists every [PLACEHOLDER: ...] left in the site source, so the owner has a
 * to-do list of facts to fill in. Usage: node scripts/list-placeholders.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'site', 'src');

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(astro|md|json|ts)$/.test(n) ? [p] : [];
  });
}

let count = 0;
for (const f of files(srcDir)) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/\[PLACEHOLDER: ([^\]]+)\]|<Placeholder text="([^"]+)"|<PhotoPlaceholder label="([^"]+)"/g)) {
      const text = m[1] ?? m[2] ?? m[3];
      if (/^[{…]/.test(text)) continue; // the component definitions themselves
      count++;
      console.log(`${relative(root, f)}:${i + 1}  ${text}`);
    }
  });
}
console.log(`\n${count} placeholder(s) to fill in.`);
