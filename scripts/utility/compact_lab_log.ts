// Compact a bot's lab_log.md when it gets too long.
// Keeps the preamble + last 2 full sessions. Older sessions become one-line summaries.
// Usage: bun scripts/utility/compact_lab_log.ts <botname>

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const MAX_LAB_LOG_LINES = 120;
const KEEP_RECENT_SESSIONS = 2;

function compactLabLog(botName: string): boolean {
  const logPath = join(process.cwd(), 'bots', botName, 'lab_log.md');
  if (!existsSync(logPath)) {
    console.log(`No lab_log.md found for bot "${botName}"`);
    return false;
  }

  const content = readFileSync(logPath, 'utf-8');
  const lines = content.split('\n');
  if (lines.length <= MAX_LAB_LOG_LINES) {
    console.log(`Lab log is ${lines.length} lines (under ${MAX_LAB_LOG_LINES}) — no compaction needed.`);
    return false;
  }

  // Find all session headers (## or ### Session N — not "Session History")
  const sessionPattern = /^#{2,3} Session \d/i;
  const sessionStarts: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (sessionPattern.test(lines[i])) {
      sessionStarts.push(i);
    }
  }

  if (sessionStarts.length <= KEEP_RECENT_SESSIONS) {
    console.log(`Only ${sessionStarts.length} sessions — need >${KEEP_RECENT_SESSIONS} to compact.`);
    return false;
  }

  // Split: preamble (before first session) + sessions
  const firstSessionLine = sessionStarts[0];

  const sessions: { headerLine: number; header: string; body: string[] }[] = [];
  for (let i = 0; i < sessionStarts.length; i++) {
    const start = sessionStarts[i];
    const end = i + 1 < sessionStarts.length ? sessionStarts[i + 1] : lines.length;
    sessions.push({
      headerLine: start,
      header: lines[start],
      body: lines.slice(start, end),
    });
  }

  // Check for "## Session History" wrapper
  const preambleLines = lines.slice(0, firstSessionLine);
  const historyHeaderIdx = preambleLines.findIndex(l => /^## Session History/i.test(l));
  const hasWrapper = historyHeaderIdx !== -1;
  const preambleEnd = hasWrapper ? historyHeaderIdx : firstSessionLine;

  // Compact old sessions, keep recent ones
  const toCompact = sessions.slice(0, -KEEP_RECENT_SESSIONS);
  const toKeep = sessions.slice(-KEEP_RECENT_SESSIONS);

  const compactedLines: string[] = [];
  const compactHeader = hasWrapper ? '### Earlier Sessions (compacted)' : '## Earlier Sessions (compacted)';
  compactedLines.push(compactHeader);
  for (const s of toCompact) {
    const bodyText = s.body.slice(1).filter(l => l.trim().length > 0);
    const summary = bodyText[0]?.replace(/\*\*/g, '').trim() ?? '(no summary)';
    const label = s.header.replace(/^#{2,3}\s*/, '');
    compactedLines.push(`- ${label}: ${summary}`);
  }
  compactedLines.push('');

  // Rebuild
  const rebuilt: string[] = [];
  rebuilt.push(...lines.slice(0, preambleEnd));
  if (hasWrapper) {
    rebuilt.push(lines[historyHeaderIdx]);
    const betweenLines = preambleLines.slice(historyHeaderIdx + 1);
    rebuilt.push(...betweenLines);
  }
  rebuilt.push(...compactedLines);
  for (const s of toKeep) rebuilt.push(...s.body);

  const before = lines.length;
  const after = rebuilt.length;
  writeFileSync(logPath, rebuilt.join('\n'));
  console.log(`Compacted ${toCompact.length} old sessions. ${before} → ${after} lines.`);
  return true;
}

// CLI
const botName = process.argv[2] || Bun.argv[2];
if (!botName) {
  console.error('Usage: bun scripts/utility/compact_lab_log.ts <botname>');
  process.exit(1);
}
compactLabLog(botName);
