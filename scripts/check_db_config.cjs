require('dotenv').config();

// INV-SEC-053: classify with the shared guard, not a substring test. A custom host
// that merely lacks "supabase.co" is not local, and a hosted URL is refused unless
// the owner opted in.
(async () => {
  const { isLocalSupabaseUrl, assertLocalSupabaseTarget } = await import('./supabase-target-guard.mjs');
  const url = process.env.VITE_SUPABASE_URL || '';
  const isLocal = isLocalSupabaseUrl(url);

  console.log(`URL: ${url}`);
  console.log(`Is Local: ${isLocal}`);
  assertLocalSupabaseTarget(url, process.env);
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
