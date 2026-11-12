# Portal Content-Security-Policy notes (moved)

These notes moved to
[`docs/architecture/CSP_NOTES.md`](../../docs/architecture/CSP_NOTES.md).

The earlier text in this file contradicts the amended INV-SEC-002 in two ways.
It said `style-src 'unsafe-inline'` must stay, and it described a single
policy that carries Stripe origins. The portal header layer is the
repository-root `vercel.json`; `apps/portal/vercel.json` defines no header.
