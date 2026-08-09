// Search bank.md files across all bots for specific items.
// Usage:
//   bun scripts/utility/search_banks.ts "cow hide"     — search for cow hide
//   bun scripts/utility/search_banks.ts "axe,sword"    — search for multiple items
//   bun scripts/utility/search_banks.ts                — list all bank contents

import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

const botsDir = join(process.cwd(), 'bots');
const query = (process.argv[2] || Bun.argv[2] || '').toLowerCase();
const searchTerms = query ? query.split(',').map(t => t.trim()) : [];

const botDirs = readdirSync(botsDir, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name !== '_template' && d.name !== 'node_modules')
  .map(d => d.name);

let found = false;

for (const bot of botDirs) {
  const bankPath = join(botsDir, bot, 'bank.md');
  if (!existsSync(bankPath)) continue;

  const content = readFileSync(bankPath, 'utf-8');
  const lines = content.split('\n').filter(l => l.startsWith('- '));

  if (searchTerms.length === 0) {
    // List all bank contents
    console.log(`\n=== ${bot} ===`);
    if (lines.length === 0) {
      console.log('  (not yet inventoried)');
    } else {
      for (const line of lines) console.log(`  ${line.slice(2)}`);
    }
    found = true;
  } else {
    // Search for specific items
    const matches = lines.filter(line => {
      const lower = line.toLowerCase();
      return searchTerms.some(term => lower.includes(term));
    });

    if (matches.length > 0) {
      console.log(`\n=== ${bot} ===`);
      for (const m of matches) console.log(`  ${m.slice(2)}`);
      found = true;
    }
  }
}

if (!found) {
  if (searchTerms.length > 0) {
    console.log(`No bank.md files contain: ${searchTerms.join(', ')}`);
  } else {
    console.log('No bank.md files found.');
  }
}
