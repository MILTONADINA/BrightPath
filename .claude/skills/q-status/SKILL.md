---
name: q-status
description: Print BrightPath Q-status — quality gates, open Q-items, standing blockers, last commit, working-tree state, suggested next action. Use when the user types `/q-status` or asks "where were we" / "what's the status" on this repo.
disable-model-invocation: true
---

# /q-status

Read-only snapshot. Produce the report in ≤30 lines. No editing, no commits.

## Steps

1. **Read `docs/CTO_QUALITY_STATE.md` §1–3** (coverage table, CI gates table, known issues table).
2. **Read the latest handoff memory** from `~/.claude/projects/D--BrightPath/memory/`. The handoff files are named `handoff_*.md`. The most recent by mtime wins.
3. **Run** `git log --oneline -10` and `git status --short` to capture the live tail.
4. **Run** `wc -l` on `docs/CTO_QUALITY_STATE.md` so you know whether to read more.

## Output template

```
BrightPath /q-status — <today's date>

Coverage gates
  Backend:   <lines>/<stmts>/<funcs>/<branches> — gate <gate> — <pass|fail>
  Portal:    <state>
  Flutter:   <line%> — floor <floor> — <pass|fail>
  Marketing: tsc clean

Open Q-items (active only)
  Q-N <sev> — <one-line description> — <status>
  ...

Standing blockers
  - <blocker> (<since date>)
  ...

Last commit
  <sha7> <subject>

Working tree
  <count> modified, <count> untracked  (or: clean)

Next durable action
  <one sentence, drawn from the topmost active Q-item or the latest handoff "Immediate next step">
```

## Rules

- Omit resolved Q-items. Active and blocked only.
- Convert any relative dates in the source to absolute (YYYY-MM-DD).
- Do not narrate the steps you ran. Print the report only.
- If `docs/CTO_QUALITY_STATE.md` is missing or stale (>14 days since last revision), say so on its own line at the top.
- If the latest handoff disagrees with the doc, trust the handoff and flag the divergence as a `note:` line.
