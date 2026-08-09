#!/usr/bin/env bun

// Backward-compatible shim:
// keeps `bun scripts/create-bot.ts <name>` working after moving script into scripts/utility/.
await import('./utility/create-bot.ts');
