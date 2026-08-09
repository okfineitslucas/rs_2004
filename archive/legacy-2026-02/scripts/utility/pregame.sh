#!/bin/bash
# Pre-game briefing — run this at session start
# Usage: bash scripts/utility/pregame.sh [botname]

BOT="${1:-TotalSnake}"

echo "⚠️  YOU KNOW HOW TO PLAY. DO NOT READ DOCS."
echo ""
echo "Your system prompt has the SDK cheat sheet and common mistakes."
echo "sdk/API.md = 525 lines = ~50 MCP bursts. DON'T."
echo "learnings/ = 2227 lines = ~100 MCP bursts. DON'T."
echo "Write code → run it → fix if broken."
echo ""
echo "HOW YOU PLAY:"
echo "  MCP bursts for novel content. Scripts for proven grinds."
echo "  Lean 10s check-ins (--quiet) to monitor scripts."
echo "  Could a script do this? → use/write one. Stop bursting."
echo ""
echo "If you catch yourself reading ANY other file — STOP."
echo "The user will call you out. That costs 10 tokens and saves 10,000."
echo ""
echo "Read these two files, then start playing:"
echo "  bots/$BOT/lab_log.md"
echo "  bots/$BOT/bank.md"
