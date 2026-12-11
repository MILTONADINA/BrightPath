# Tripwire hit

Runbook for the `tripwire_hit_total` production signal (ADR-013, a delegated
decision, not owner-signed). The tripwire is off unless
`BRIGHTPATH_TRIPWIRES_ENABLED=true`.

## What it means

Someone requested a decoy path that no BrightPath client, document or
integration ever uses. The request got the ordinary 404. Nothing was served and
nothing was blocked.

## What the signal tells you

Only the decoy class and the method class. It carries no address, path, header,
body or user. Use the time of the hit to look at the edge or proxy logs for the
same minute if you need the source.

## Triage

1. `cms_probe` or `secret_file`: internet-wide scanning. Review once a day. Act
   only if the rate jumps far above its usual level.
2. `admin_console` or `debug_dump`: someone is mapping BrightPath itself. Within
   the hour, check the edge logs for that minute, look for the same source on
   real routes (sign-in attempts, enumeration, 403 bursts) and check the
   abuse-budget and auth-denial signals.
3. If the same source also touched real data routes or authenticated
   successfully, treat it as a suspected incident and follow
   `PERSONAL_DATA_BREACH.md`.

## Do not

- Do not block an address automatically on a hit: schools often share one
  network address.
- Do not mount a handler on a decoy path or publish a decoy anywhere.
