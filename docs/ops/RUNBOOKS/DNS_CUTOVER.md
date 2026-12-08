# Runbook: DNS cutover (move the production hostnames)

Status: DRAFT. Not rehearsed. No custom domain is recorded as bought in the repository
(`docs/ops/LAUNCH_PACKET.md` row 6). Production concern #157. Single points: SPOF-04, SPOF-02 in
`docs/ops/SPOF_REGISTER.md`.

What "cutover" means here: the first time the production hostnames point at the real host, and any
later move of them (new host, new registrar, recovery after a host loss). Nothing in the repository
changes DNS for you: there is no zone file, no infrastructure-as-code and no script. Every DNS
change below is a manual action in the provider's dashboard, and the records themselves are
`NOT YET POSSIBLE` to apply from this repository.

## 1. Trigger

- First go-live on the chosen domain.
- The host changes (path (a) to path (b) or the reverse, `LB-28-HOSTING.md`, status OPEN).
- The host is lost and a rebuild gets a new origin identity
  (`docs/ops/SELFHOST_RUNBOOK.md` section 5, step 6: "repoint DNS if the Tunnel identity changed").
- The registrar or DNS account is lost or must be left.

## 2. What the cutover changes for users

- Portal sessions are bound to the hostname. The cookie name is `__Host-bp_session` with `Path=/`,
  `Secure`, `HttpOnly`, `SameSite=Lax` and no `Domain` attribute
  (`backend/src/auth/bff-http-policy.helper.ts:6,192`). A new hostname means every user signs in
  again, and the portal and its `/api` must be served from one origin (ADR-005; LB-29 "Facts").
- Email authentication (SPF, DKIM, DMARC) lives in the zone (`LAUNCH_PACKET.md` rows 7-10). A new
  zone without those records stops provider mail from being accepted, even though the application
  is healthy. See `MAIL_PROVIDER_OUTAGE.md`.
- Strict transport security can become permanent. The root `vercel.json` sends
  `max-age=31536000; includeSubDomains` (`vercel.json:40`) and the marketing project sends
  `max-age=31536000; includeSubDomains; preload` (`apps/marketing/vercel.json:39`); the portal
  project sets none (checked by search, line absent). The owner decision recorded for a custom
  domain is to start without `includeSubDomains` and preload until the hostname inventory is
  complete (LB-29 "Recommendation"). Submitting a domain to a preload list is effectively
  irreversible: do not do it at cutover. UNVERIFIED whether the three files have been changed yet.
- Backend settings that name the origin: `FRONTEND_URL` (required, `backend/src/app-env-validation.ts:31`),
  `MARKETING_URL` and `API_PUBLIC_URL` (`backend/src/app-setup.ts:34,97-100`). A browser calling the
  API from a new origin is refused by CORS until `FRONTEND_URL` matches.
- The sign-in service has its own site URL and redirect allow-list in its Auth settings. They are
  provider configuration, not repository code, and must be changed in step with the hostname.
- Provider callbacks (payment, mail) must point at the owner's domain, not the host's default
  name (`SELFHOST_RUNBOOK.md` section 2.2). No payment rail is enabled in the first profile.

## 3. Before the change (do all of it, in order)

1. Write T0 and open a log. Record the current records by copying them out of the dashboard
   (export, or screenshots stored privately). This is the rollback.
2. Lower the TTL of every record you will change to 300 seconds, and wait the old TTL. The records
   table in `docs/deployment/DEPLOYMENT_GUIDE.md:73-78` uses 300. Without this the rollback is as
   slow as the old TTL.
3. Confirm the new origin answers on its own default hostname first:
   `curl -sS https://<new-origin>/api/v1/health` returns `{"status":"ok"}`
   (`SELFHOST_RUNBOOK.md:214`; it does not touch the database). Then
   `curl -sS https://<new-origin>/api/v1/health/detailed` shows the database healthy
   (`backend/src/common/health.controller.ts:50`).
4. Confirm the registrar account is safe: multi-factor with a passkey or hardware key, a second
   factor on a second device, registrar lock, DNSSEC and auto-renew set per `LAUNCH_PACKET.md`
   row 6. Changing DNS on an account you cannot recover is the main risk.
5. Prepare the new records: the host's records, the mail provider's verified sender records
   (SPF, DKIM), the DMARC record starting at `p=none`, and a CAA record allowing the certificate
   authority the host uses (`LAUNCH_PACKET.md` rows 7 and 10). The host-specific values come from
   the host's dashboard. Cloudflare note from the guide: set the `api` record to DNS only, not
   proxied, until TLS and health answers are verified (`DEPLOYMENT_GUIDE.md:80-81`).
6. Prepare the application settings: `FRONTEND_URL`, `MARKETING_URL`, `API_PUBLIC_URL`, and the
   sign-in service site URL and redirect list. Do not apply them yet.

## 4. The change

1. Add the new records. Do not delete the old ones yet where both can coexist.
2. Set the application settings and redeploy, or apply the sign-in service settings, in the same
   window as the DNS change, so the origin and the allowed origin move together.
3. Assign the domains in the host project (Vercel project, Settings, Domains:
   `DEPLOYMENT_GUIDE.md:85-105`), and wait for the certificate.
4. Self-host only: route the hostname to the tunnel and keep exactly one connector for it
   (`SELFHOST_RUNBOOK.md:64-70`). A second connector splits traffic between two origins.

## 5. Verify

Standard commands, not repository tooling:

- `dig +short <app-host>` and `dig +short NS <zone>` return the intended values from at least two
  public resolvers.
- `curl -sSI https://<app-host>/` returns 200 and a valid certificate; check the security headers
  you expect on the portal.
- `curl -sS https://<app-host>/api/v1/health` returns `{"status":"ok"}`.
- Sign in once on the new host and read one list page. Confirm the session cookie is
  `__Host-bp_session` and the browser stored it.
- Mail: one recovery message for a synthetic account arrives and its link opens the new origin
  only (`MAIL_PROVIDER_OUTAGE.md` section 5). Check the sender DNS records with
  `dig +short TXT <domain>`.
- `.github/workflows/post-deploy-smoke.yml` exists as a post-deployment check. Whether it can run
  is unverified because hosted Actions minutes are exhausted (`docs/ops/LOCAL_ACTIONS_RUNNER.md:5`).

## 6. Rollback

1. Restore the exported old records. With the TTL lowered in section 3 the change reverses in
   about five minutes.
2. Revert the application settings and redeploy, or restore the sign-in service settings.
3. If a mail or provider message went out with the new origin in a link, it will keep working only
   while the new origin answers. Leave the new origin up until the old links expire.
4. Users who signed in on the new host are signed out by the rollback. That is expected.
5. A deployment rollback (the code, not the DNS) is `docs/runbooks/deployment-rollback.md`. A
   Vercel rollback does not update crons (`OWNER-OPS-001.md` "Facts"), so check `CRON_FAILURE.md`
   after one.

## 7. `NOT YET POSSIBLE`

- Applying or diffing the zone from the repository (no zone file, no tool).
- Detecting an expiring domain or certificate: nothing in the repository checks it.
- Recovering a lost registrar account: provider support only.
- A rehearsed cutover: none has been done, on any host.
