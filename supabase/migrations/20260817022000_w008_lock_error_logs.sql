-- error_logs contains stack traces, URLs, user ids and diagnostic context.
-- It is an operational sink owned by NestJS/service_role, never PostgREST.
REVOKE ALL PRIVILEGES ON TABLE public.error_logs
  FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.error_logs TO service_role;

DO $$
DECLARE
  privilege_name text;
BEGIN
  FOREACH privilege_name IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']
  LOOP
    IF has_table_privilege(
      'authenticated',
      'public.error_logs',
      privilege_name
    ) THEN
      RAISE EXCEPTION
        'authenticated still has % on public.error_logs', privilege_name;
    END IF;
    IF has_table_privilege('anon', 'public.error_logs', privilege_name) THEN
      RAISE EXCEPTION 'anon still has % on public.error_logs', privilege_name;
    END IF;
    IF NOT has_table_privilege(
      'service_role',
      'public.error_logs',
      privilege_name
    ) THEN
      RAISE EXCEPTION
        'service_role lacks % on public.error_logs', privilege_name;
    END IF;
  END LOOP;
END $$;
