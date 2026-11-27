# Deprecated Deployment Guide

> **DO NOT EXECUTE THIS HISTORICAL PROCEDURE.** It described an obsolete
> deployment model and unsafe browser-prefixed payment credentials. Git history
> retains it for audit purposes.

Use the current, Vercel-specific
[`deployment/DEPLOYMENT_GUIDE.md`](deployment/DEPLOYMENT_GUIDE.md). Hosting is
governed by
[`ADR-002-BACKEND-HOSTING-VERCEL.md`](architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md),
and production promotion is governed by
[`ops/RELEASE_PROCESS.md`](ops/RELEASE_PROCESS.md).

Never place a payment secret, service-role key, webhook secret, signing key, or
other credential in a `VITE_` or `NEXT_PUBLIC_` variable: those prefixes publish
the value in the browser bundle.
