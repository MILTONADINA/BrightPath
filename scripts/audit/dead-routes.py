#!/usr/bin/env python3
"""
Enumerate EVERY portal API call that hits a backend route which does not exist
(guaranteed 404), deterministically — no LLM sampling.

Route table  = backend/openapi.json paths  ∪  a controller-decorator scrape
               (the scrape closes a ~3-route gap where the spec lags the code).
Portal calls = regex over `backendApi.<method>(<path>, …)` with re.DOTALL
               (mandatory: without it ~600 prettier-wrapped call sites are missed).

A portal path matches a backend route when, after canonicalizing every path
parameter to `*`, some backend route's regex accepts it.

Exit 1 (and print the list) if any dead route survives the allowlist; exit 0 when
zero. Run from the repo root:  python3 scripts/audit/dead-routes.py [--list]
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PREFIX = "/api/v1"

# Portal call sites whose first arg is a runtime variable, not a literal — the
# regex cannot see the path, so they are resolved here (verified by reading each).
# Keeping this list tiny and explicit is the honest alternative to silently
# dropping un-parseable sites. See docs: safeGet wrapper + 3 ternaries + createResource.
DYNAMIC_ALLOWLIST_NOTE = "resolved via safeGet(literal,…) recovery + createResource table below"


def canon(path: str) -> str:
    """Normalize a path so params compare equal: {id}/:id/${expr} -> '*'."""
    path = path.split("?")[0]
    # A ${...} NOT preceded by '/' is a query/suffix builder appended to the URL
    # (e.g. `/guardians${params}` where params is a '?a=b' string) — it never adds
    # a path SEGMENT, so strip it and everything after. A '/${id}' path param is
    # kept (handled below). This avoids false 'dead' hits on query-string routes.
    path = re.sub(r"(?<!/)\$\{[^}]*\}.*$", "", path)
    path = (path.rstrip("/") or "/")
    path = re.sub(r"\$\{[^}]*\}", "*", path)   # remaining /${id} path params
    path = re.sub(r"\{[^}]*\}", "*", path)      # openapi brace param
    path = re.sub(r":[A-Za-z0-9_]+", "*", path) # nest :param
    return path


def load_openapi_routes():
    spec = json.load(open(os.path.join(ROOT, "backend", "openapi.json")))
    routes = set()
    for p, methods in spec["paths"].items():
        for m in methods:
            routes.add((m.upper(), canon(p)))
    return routes


CTRL_BASE = re.compile(r"@Controller\(\s*['\"]([^'\"]*)['\"]")
ROUTE_DEC = re.compile(r"@(Get|Post|Put|Patch|Delete)\(\s*['\"]([^'\"]*)['\"]")
ROUTE_DEC_BARE = re.compile(r"@(Get|Post|Put|Patch|Delete)\(\s*\)")


def scrape_controller_routes():
    """Union the spec with a decorator scrape so a spec lag can't hide a real route."""
    routes = set()
    base = os.path.join(ROOT, "backend", "src")
    for dp, _, files in os.walk(base):
        for fn in files:
            if not fn.endswith(".controller.ts"):
                continue
            src = open(os.path.join(dp, fn), encoding="utf-8", errors="replace").read()
            bm = CTRL_BASE.search(src)
            prefix = bm.group(1).strip("/") if bm else ""
            for m in ROUTE_DEC.finditer(src):
                seg = m.group(2).strip("/")
                full = "/".join(x for x in [PREFIX.strip("/"), prefix, seg] if x)
                routes.add((m.group(1).upper(), canon("/" + full)))
            for m in ROUTE_DEC_BARE.finditer(src):
                full = "/".join(x for x in [PREFIX.strip("/"), prefix] if x)
                routes.add((m.group(1).upper(), canon("/" + full)))
    return routes


# backendApi.get('/x')  /  backendApi.post<T>(`/x/${id}`, body)  — DOTALL for wraps
CALL = re.compile(
    r"backendApi\.(get|post|put|patch|delete)\s*(?:<[^>()]*>)?\s*\(\s*([`'\"])(.*?)\2",
    re.DOTALL,
)
# safeGet<T>('/x', fallback) wrapper — recovers the ~12 `url`-variable sites
SAFEGET = re.compile(r"safeGet\s*(?:<[^>()]*>)?\s*\(\s*([`'\"])(.*?)\1", re.DOTALL)
# createResource<T>('/x') registry — 13 resources under lib/api/index.ts.
# A resource whose LIST (GET /x) route is missing is dead wholesale; we report
# just the GET rather than speculatively expanding to POST/PATCH/DELETE the
# portal may never call (that only inflates the triage queue with false deads).
CREATE_RES = re.compile(r"createResource\s*(?:<[^>()]*>)?\s*\(\s*([`'\"])(.*?)\1", re.DOTALL)
# The createResource ENGINE itself lives in this file and issues generic
# backendApi calls with a `${resourcePath}` variable — skip those literal-less
# calls (resolved via the CREATE_RES registrations instead).
ENGINE_FILE = os.path.join("apps", "portal", "src", "lib", "api", "index.ts")


def collect_portal_calls():
    calls = []  # (method, canon_path, file, rawpath)
    base = os.path.join(ROOT, "apps", "portal", "src")
    for dp, _, files in os.walk(base):
        for fn in files:
            if not (fn.endswith(".ts") or fn.endswith(".tsx")):
                continue
            if fn.endswith(".test.ts") or fn.endswith(".test.tsx") or fn.endswith(".spec.ts"):
                continue
            fp = os.path.join(dp, fn)
            src = open(fp, encoding="utf-8", errors="replace").read()
            rel = os.path.relpath(fp, ROOT)
            is_engine = rel == ENGINE_FILE
            for m in CALL.finditer(src):
                raw = m.group(3)
                if raw.startswith("http"):  # absolute URL to a 3rd party — not our backend
                    continue
                # The createResource engine builds paths from a `${resourcePath}`
                # variable → canon() collapses to /api/v1/* — not a real dead route.
                if is_engine and raw.lstrip("/").startswith("${"):
                    continue
                calls.append((m.group(1).upper(), canon(PREFIX + "/" + raw.lstrip("/")), rel, raw))
            for m in SAFEGET.finditer(src):
                raw = m.group(2)
                if raw.startswith("http") or not raw.startswith("/"):
                    continue
                calls.append(("GET", canon(PREFIX + "/" + raw.lstrip("/")), rel, raw))
            for m in CREATE_RES.finditer(src):
                raw = m.group(2)
                if not raw.startswith("/"):
                    continue
                calls.append(("GET", canon(PREFIX + "/" + raw.lstrip("/")), rel, raw))
    return calls


def build_matcher(routes):
    # group route path-regexes by method for fast matching
    by_method = {}
    for method, path in routes:
        rx = "^" + re.escape(path).replace(r"\*", r"[^/]+") + "$"
        by_method.setdefault(method, []).append(re.compile(rx))
    def matches(method, path):
        for rx in by_method.get(method, []):
            if rx.match(path):
                return True
        return False
    return matches


def main():
    routes = load_openapi_routes() | scrape_controller_routes()
    matches = build_matcher(routes)
    calls = collect_portal_calls()

    dead = {}  # (method, canon_path) -> set(files)
    for method, path, rel, raw in calls:
        if not matches(method, path):
            dead.setdefault((method, path), set()).add(rel + "  «" + raw + "»")

    total = len(calls)
    matched = total - sum(1 for m, p, _, _ in calls if not matches(m, p))
    uniq = len(dead)
    sites = sum(len(v) for v in dead.values())

    print(f"portal call sites parsed : {total}")
    print(f"matched to a backend route: {matched}")
    print(f"DEAD (unique route)       : {uniq}")
    print(f"DEAD (call sites)         : {sites}")

    if "--json" in sys.argv:
        out = [
            {"method": m, "path": p, "sites": sorted(dead[(m, p)])}
            for (m, p) in sorted(dead)
        ]
        json.dump(out, open(os.path.join(ROOT, "scripts", "audit", "dead-routes.json"), "w"), indent=2)
        print(f"wrote scripts/audit/dead-routes.json ({len(out)} routes)")

    if "--list" in sys.argv and dead:
        print("\n--- dead routes (method path  ← sites) ---")
        for (method, path) in sorted(dead):
            print(f"{method:6} {path}")
            for s in sorted(dead[(method, path)]):
                print(f"          {s}")

    # module rollup
    if dead:
        mod = {}
        for (method, path) in dead:
            seg = path.split("/")
            key = seg[3] if len(seg) > 3 else path
            mod[key] = mod.get(key, 0) + 1
        print("\n--- dead routes by module ---")
        for k, v in sorted(mod.items(), key=lambda x: -x[1]):
            print(f"  {v:3}  /{k}")

    sys.exit(1 if dead else 0)


if __name__ == "__main__":
    main()
