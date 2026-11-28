# Vendored Supabase self-hosting files

Source: https://github.com/supabase/supabase/tree/1fcd420530924ac653816f5a5211085e67959f5d/docker
(the `master` commit fetched on 2026-11-05; the official self-hosting compose is `docker/docker-compose.yml`).
Licence: Apache License 2.0 (copy at `volumes/LICENSE.supabase`). Files are unmodified, except the
local patch listed under Local patches.

Re-vendor only with a reviewed diff. Check the new files against the image tags pinned in
`deploy/selfhost/docker-compose.yml`, then update the checksums below.

| File | SHA-256 |
|---|---|
| volumes/api/envoy/cds.yaml | 9f2df9e1355cbeda3ecca809bffca9ed439bb18a66b82ca07caf97e27c34c291 |
| volumes/api/envoy/docker-entrypoint.sh | 8a0c9503764de32ba39e0d81e73629457b13ec42ef19897e30e4918c996d0508 |
| volumes/api/envoy/envoy.yaml | 3697f23b0be9ec5b829f937c600eb9b878f1f778ab510b42ad5e4f14742447e9 |
| volumes/api/envoy/lds.template.yaml | e727503ce58783624fcd2404e85942e48f5f707b31cfbb43d9f80173cd0bb21c (patched; upstream 51496623f48fe6178634fdd71efa72ec88ee46692a963cf8ec137ff667d9c52a) |
| volumes/db/jwt.sql | c1d3f5c01e44646c2e533c5a1c111821cc49cb5a4c2534e08cddad61d8fb0339 |
| volumes/db/roles.sql | 3ad717b225daa38aa982da26750f35641eb404e1eb5e69a763c22236ab96c1b2 |
| volumes/functions/main/index.ts | 239b2dac871ec05baa2648196240ad3027ae0f6b5da71f4b45ff17df0f360fa2 |
| volumes/functions/main/memory-pressure.ts | d4b193f43f81abc006a5aca1abc5a41f850800ad6b95370ddac39abef840c269 |

The two `volumes/functions/main/` files are the edge runtime's `main` router, vendored on 2026-11-27 from
https://github.com/supabase/supabase/tree/1fcd420530924ac653816f5a5211085e67959f5d/docker/volumes/functions/main
(same commit as above), unmodified. They are used only by the optional `functions` compose profile, with
`supabase/edge-runtime:v1.77.9`, the tag that commit's `docker/docker-compose.yml` pins. Upstream mounts them at
`/home/deno/functions/main`; here they are mounted at `/home/deno/main` (the `--main-service` argument), so the
repository's `supabase/functions` tree can be mounted read-only and unchanged at `/home/deno/functions`, which
is the path the router serves from. The upstream `volumes/functions/deno.jsonc` and `volumes/functions/hello`
are not vendored: BrightPath's functions import by full specifier (`npm:`, `https:`), and the router runs
without that import map.

Local patches (re-apply on every re-vendor until upstream carries an equivalent fix):
- `volumes/api/envoy/lds.template.yaml`, SEC-F9 (CWE-1333): the apikey-copy and apikey-translate Lua
  filters scanned the attacker-controlled query string with `string.gmatch(query, "([^&]+)=([^&]*)")`
  and `string.match(part, "([^=]+)=(.*)")`, which backtrack quadratically on a long query with no `&`
  or `=` (about 8 s of worker CPU per filter for 50,000 characters). They now use a linear segment
  scan (`query_apikey`) with the same results. `tests/envoy-query-apikey.test.mjs` runs the real
  filter code for the time bound and checks the results against the upstream loop.

Not vendored (not needed by this stack, which omits Studio, Realtime, analytics, pooler,
imgproxy, postgres-meta and the webhooks schema, and runs the edge runtime only as an optional profile): `volumes/db/realtime.sql`,
`volumes/db/webhooks.sql`, `volumes/db/logs.sql`, `volumes/db/pooler.sql`, `volumes/db/_supabase.sql`.

Not vendored, BrightPath's own: `volumes/db/bp-selfhost-init.sql` (mounted as init-scripts/99-aa-bp-selfhost.sql, before roles.sql). It creates supabase_functions_admin, which the image does not create without pg_net. See the README, Synthetic seed section.

Not vendored, BrightPath's own: `volumes/functions/loopback-envoy.yaml`, the TCP forward from the edge
runtime's loopback port 8000 to `api-gw:8000` (see the comment in that file and in `docker-compose.yml`).
