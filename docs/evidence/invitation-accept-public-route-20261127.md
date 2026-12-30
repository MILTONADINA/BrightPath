# Invitation acceptance route is public (feature 96 O-96-3, US-21.3)

Finding: BP-INVITATION-ISSUE-001 / BP-INVITATION-ACCEPT-001 in the 2026-11-26 staging
re-record. The mailed link `/accept#t=<token>&purpose=setup` forwards to `/identity/accept`,
which was mounted in `identityRoutes` inside the `<ProtectedRoute />` tree. A signed-out
invitee was sent to `/auth` and never saw "Set your password and join".

Fix (portal only):

- `apps/portal/src/routes/identity.routes.tsx`: `/identity/accept` moved out of
  `identityRoutes` into `identityPublicRoutes`.
- `apps/portal/src/routes/index.tsx`: `identityPublicRoutes` is mounted with the public
  routes, outside `<ProtectedRoute />`.

Only the acceptance route moved. The other ceremony routes a signed-out person needs
(`/auth/recovery`, `/auth/setup`, `/auth/mfa`, `/reset-password`, `/accept*`) were already
public. `/identity/contexts`, `/identity/account`, `/identity/invitations` and
`/learners/:learnerId/relationships` read or change data and stay protected. `ProtectedRoute`
did not change.

Test: `apps/portal/src/routes/__tests__/identity-accept.public-route.test.tsx` runs the real
`AppRoutes` table. It covers the signed-out setup view, the token staying in the fragment and
the BFF body, the refusal for a missing, malformed or expired token, the generic refusal for a
signed-in user on the wrong account, and the sign-in redirect for each other identity route.
When the route is put back under the protected tree, 6 of its 10 cases fail.

Open: the spec does not require the page to clear the fragment from the address bar, so the
page does not. Feature 96 says the accept page MUST send `Referrer-Policy: no-referrer`, but
`strict-origin-when-cross-origin` is set today in the root `vercel.json`,
`apps/portal/nginx.conf` and `apps/portal/vite.config.ts`. Browsers never
send a fragment in `Referer`, but that header policy still needs a decision.
