# LB-29 — Custom domain and DNS (portal, API, marketing, email)

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-29 |
| Accountable | The owner (purchase and DNS); LANE-OPS then configures |
| Status | OPEN |
| Unblocks | The exact BFF origin, CORS, CSP and `FRONTEND_URL`; the email sending domain for invitations and recovery (LB-17); the HSTS scope |

## Question

Which domain will BrightPath use, and which hostnames serve the portal, the API,
the marketing site and outgoing email?

## Facts

- ADR-005: browser sessions are same-origin BFF cookies, and unrelated
  `vercel.app` sites cannot share a cookie, so the portal and its `/api` must be
  served from one origin.
- Email providers authenticate the sending domain with SPF, DKIM and DMARC
  records; a `vercel.app` hostname cannot carry them.
- `SECURITY_SPEC.md` section 1.1: `includeSubDomains` and preload require a
  complete hostname inventory. Three files already send
  `max-age=31536000; includeSubDomains; preload`: `apps/marketing/vercel.json`
  (line 39), `apps/portal/vercel.json` (line 51) and the root `vercel.json`
  (line 44). That is harmless on `vercel.app` but binding on a custom domain.
  Under Option A the marketing site serves the apex domain, so its header would
  bind every subdomain.
- The June 2026 budget snapshot puts one `.com` at about $11 per year
  (`docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md`).
- The public footer and contact page show a personal email address.

## Options

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Register one `.com` now** | `app.<domain>` serves the portal and its same-origin `/api` rewrite; `<domain>` and `www.<domain>` serve marketing; email is sent from the domain with SPF, DKIM and DMARC; `api.<domain>` is reserved for later non-browser clients | About $11 per year |
| B. Stay on `vercel.app` hostnames | The BFF can still run behind a portal rewrite, but authenticated email cannot be sent, so LB-17 is blocked | $0 |

## Recommendation

**Option A.** On the new domain, start HSTS without `includeSubDomains` and
preload until the hostname inventory is complete, then enable them. That
changes the header in all three files: `apps/marketing/vercel.json` first,
because it serves the apex, then `apps/portal/vercel.json` and the root
`vercel.json`. Optionally replace the personal address on the public site with
a domain mailbox.

## Until decided

The BFF origin and email domain cannot be finalized; LB-17 waits.

## How to answer

"Domain: _name_.com, registrar _x_; Option A."
