# Owner Runbook — Enable Social Login (Google / Microsoft / Facebook / X)

> **Why this is owner-only:** each provider needs a real OAuth app created in
> that company's developer console using YOUR organization's account — I cannot
> create those. Until a provider is both (a) configured in Supabase and (b)
> listed in `VITE_OAUTH_PROVIDERS`, the portal **deliberately hides** its
> button (so users never hit a "provider is not enabled" dead end). Email
> signup/login works regardless.

Audited 2026-06-10: probing `…/auth/v1/authorize?provider=<p>` returned
`400 provider is not enabled` for google, azure, facebook, twitter AND apple —
i.e. **no social provider is currently configured**. That is the entire reason
"signup with Google/X" did not work.

## Per provider (do the ones you want)

### Google
1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID
   (type: Web application).
2. Authorized redirect URI: `https://goyccjlekcczyyjipcqx.supabase.co/auth/v1/callback`
3. Copy the Client ID + Client Secret.
4. Supabase Dashboard → Authentication → Providers → Google → enable, paste both.

### Microsoft (azure)
1. Azure Portal → App registrations → New registration.
2. Redirect URI (Web): `https://goyccjlekcczyyjipcqx.supabase.co/auth/v1/callback`
3. Create a client secret (Certificates & secrets).
4. Supabase → Providers → Azure → enable, paste Application (client) ID + secret
   (+ tenant/URL if prompted).

### Facebook
1. developers.facebook.com → Create App → add Facebook Login.
2. Valid OAuth Redirect URI: `https://goyccjlekcczyyjipcqx.supabase.co/auth/v1/callback`
3. Supabase → Providers → Facebook → enable, paste App ID + App Secret.

### X (Twitter)
1. developer.twitter.com → Project & App → enable OAuth 2.0.
2. Callback URI: `https://goyccjlekcczyyjipcqx.supabase.co/auth/v1/callback`
3. Supabase → Providers → Twitter → enable, paste API Key + Secret.

## Then flip them on in the portal

Set the env var to exactly the providers you configured, and redeploy the portal:

```bash
# in the portal Vercel project (or .env), comma-separated, no spaces needed:
VITE_OAUTH_PROVIDERS=google,azure        # whichever you actually enabled
```
The Google/Microsoft buttons now appear on the login + signup pages and work.
Add `facebook` / `twitter` to the list as you enable them. Leave it empty to
hide all social buttons.

## Verify it worked
```bash
curl -s "https://goyccjlekcczyyjipcqx.supabase.co/auth/v1/authorize?provider=google&redirect_to=https://bright-path-ten.vercel.app/auth/callback" -o /dev/null -w "%{http_code} %{redirect_url}\n"
# configured  → 302 redirecting to accounts.google.com/...
# not yet     → 400 "provider is not enabled"
```
The `/auth/callback` handler already completes the session exchange — no code
change needed once the provider is live.
