#!/bin/bash
# Session timer with periodic reminders
# Usage: bash scripts/utility/session_timer.sh <minutes>
#
# Outputs a reminder every 30s. Check with TaskOutput(timer_id, block=false)
# between operations to see the latest reminder + time remaining.

MINUTES=${1:-10}
TOTAL_SECONDS=$((MINUTES * 60))
INTERVAL=30
ELAPSED=0

REMINDERS=(
  "CHECKLIST: Something fail? STOP. Read learnings/*.md BEFORE retrying."
  "CHECKLIST: Could a script do this? Check scripts/ catalog in MEMORY.md."
  "CHECKLIST: Stuck walking? Use findBlockingDoors() + hasLineOfWalk(). Diagnose, don't retry."
  "CHECKLIST: Think about inventory space. Full food = no loot. Use --bank + --restock."
  "CHECKLIST: Use --quiet + fire-and-forget. Think/improve scripts while monitoring."
  "CHECKLIST: Check learnings/actions.md before writing new MCP burst code."
)

IDX=0
echo "[Timer] ${MINUTES}m session started. Reminders every ${INTERVAL}s."

while [ $ELAPSED -lt $TOTAL_SECONDS ]; do
  sleep $INTERVAL
  ELAPSED=$((ELAPSED + INTERVAL))
  REMAINING=$(( (TOTAL_SECONDS - ELAPSED) / 60 ))
  REMAIN_SEC=$(( (TOTAL_SECONDS - ELAPSED) % 60 ))

  REMINDER=${REMINDERS[$((IDX % ${#REMINDERS[@]}))]}
  IDX=$((IDX + 1))

  echo "[${REMAINING}m${REMAIN_SEC}s left] ${REMINDER}"
done

echo "SESSION TIMER COMPLETE — Save session now! Update lab_log.md, run bank.ts scan, update MEMORY.md."
