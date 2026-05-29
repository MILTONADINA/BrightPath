-- Security advisor 0024 (rls_policy_always_true): login_attempts_insert used
-- WITH CHECK (true), letting any PostgREST client (anon/authenticated) insert
-- spoofed login records. login_attempts rows are ONLY written by the backend
-- (security-lockout.service.ts / security-sessions.service.ts) via Prisma over
-- the `postgres` connection, which has rolbypassrls=true and therefore bypasses
-- RLS entirely. No client legitimately inserts. Lock client inserts to deny-all;
-- the backend keeps writing normally. Clears the advisor WARN.
DROP POLICY IF EXISTS "login_attempts_insert" ON public.login_attempts;
CREATE POLICY "login_attempts_insert" ON public.login_attempts
  FOR INSERT WITH CHECK (false);
