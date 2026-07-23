---
name: edge-deploy-drift
description: Compute which Supabase edge functions have local fixes newer than their deployed version, and emit the exact deploy command. Use when asking "which edge functions need redeploying", at loop convergence when surfacing the owner-gated backlog, or after any round that edits supabase/functions/**. Exists because merged edge fixes are NOT live until `supabase functions deploy` — a fixed money bug can stay live in prod indefinitely.
---

# edge-deploy-drift — merged-but-not-deployed edge functions

Edge functions deploy ONLY via `supabase functions deploy <name>` (owner-gated;
NOT part of the Vercel deploy). Every audit round that fixes one grows a silent
backlog. This skill computes the drift list from ground truth, not memory.

## Step 1 — last local change per function (git, authoritative)

```bash
cd /Users/milto/Projects/BrightPath
for d in supabase/functions/*/; do
  fn=$(basename "$d")
  [ "$fn" = "_shared" ] && continue
  ts=$(git log -1 --format=%cI -- "$d" 2>/dev/null)
  echo "$ts  $fn"
done | sort -r
```

Also include `_shared/` in reasoning: a `_shared` change means EVERY function
importing the touched file is stale even if its own dir is untouched — check
`git log -1 --format=%cI -- supabase/functions/_shared/` and grep importers.

## Step 2 — deployed versions (Supabase MCP)

Use the `list_edge_functions` tool on the claude.ai Supabase MCP server (load
via ToolSearch if deferred). Each entry has `updated_at` (last deploy time) —
compare against Step 1's commit times. No MCP access → ask Milton to run
`supabase functions list` and paste the output; do NOT guess deploy times.

## Step 3 — report

Emit a table: function | last local commit | last deploy | STALE/CURRENT, then
the single command for everything stale:

```
supabase functions deploy <fn1> <fn2> …
```

Flag money-path functions (mpesa/airtel/mtn/stripe webhooks, initiate-*
payments) FIRST — stale there means a fixed money bug is still live.

## Caveats

- Deploying is an OWNER action (needs the linked project + access token). This
  skill only computes and reports; never run the deploy itself without Milton
  saying so in this conversation.
- A function created locally but absent from the deployed list is NEW —
  deploying it is a product decision (it goes live), surface it separately.
