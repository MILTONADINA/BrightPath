/**
 * The globally installed `supabase.rpc` double (see setup-tests.ts). Kept in its
 * own module so setup-fixture-contract.test.ts can assert the installed double
 * is this function and exercise it with RPC names absent from the generated
 * Database type — which is exactly the property under test.
 */
export function supabaseRpcDouble(functionName: string, _params?: unknown) {
  // INV-VERIFY-023. `acquire_import_lock` / `release_import_lock` used to be
  // fully implemented here — a lock map keyed on `${tenant}:${entityType}`
  // with a 30-minute expiry sweep. Neither Postgres function exists: grep
  // over supabase/migrations, backend/prisma/applied-ddl.sql, backend/src,
  // supabase/functions and the portal's own source finds no definition and
  // no caller. The double was therefore standing in for a subject that does
  // not exist, and any assertion routed through it certified an exclusive-
  // import-lock guarantee the product never made. Against the live database
  // PostgREST answers PGRST202, so that is what the double answers now.
  //
  // What DOES serialise bulk imports is per-request idempotency:
  // supabase/functions/_shared/import-idempotency.ts reserves the key in
  // public.idempotency_keys and replays or 409s a concurrent claim. Two
  // imports of the same file under DIFFERENT idempotency keys are NOT
  // serialised — there is no entity-level lock — and no test here may imply
  // otherwise.
  if (functionName === 'acquire_import_lock' || functionName === 'release_import_lock') {
    return Promise.resolve({
      data: null,
      error: {
        code: 'PGRST202',
        message: `Could not find the function public.${functionName} in the schema cache`,
        details: null,
        hint: null,
      },
    });
  }

  // Default RPC response
  return Promise.resolve({
    data: { success: true },
    error: null
  });
}
