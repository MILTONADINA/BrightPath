#!/usr/bin/env python3
"""Read-only source recheck; writes NEW evidence only, never imports product code.

Use --inventory for source observations; --write/--check consume reviewed decisions.
This is a documentary scanner, not a product test suite or release gate.
"""
from pathlib import Path
import collections
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
BASE = '419ee941f4ab520f2e4b3e6739e6429667da987d'
FILES = subprocess.check_output(['git', 'ls-files'], cwd=ROOT, text=True).splitlines()
SOURCES = {}
for p in FILES:
    if any(x in p.split('/') for x in ('.env', 'node_modules')) or '/.env' in p:
        continue
    if p.startswith(('backend/src/', 'backend/scripts/', 'backend/prisma/', 'supabase/migrations/',
                     'supabase/functions/', 'scripts/', 'deploy/', 'apps/portal/src/',
                     'features/', 'docs/architecture/ADR/')) and p.endswith(('.ts', '.tsx', '.sql', '.mjs', '.js', '.py', '.sh', '.md')) or p == 'supabase/seed.sql':
        SOURCES[p] = (ROOT / p).read_text(errors='replace')

def load(name):
    return json.loads((OUT / name).read_text())

def location(p, s, pos):
    return f'{p}:{s.count(chr(10), 0, pos) + 1}'

def evidence(p, s, pos):
    line = s.count('\n', 0, pos) + 1
    return {'location': f'{p}:{line}', 'line': s.splitlines()[line - 1].strip()}

def canon(path):
    path = re.sub(r'\$\{[^}]*\}', ':param', path)
    path = re.sub(r'\{[^}]*\}', ':param', path)
    path = re.sub(r':[^/]+', ':param', path)
    return '/' + path.strip('/')

def strip_comments(s):
    # Preserve offsets and quoted strings, including SQL/template strings.
    pattern = r"('(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`)|(/\*[\s\S]*?\*/|//[^\n]*)"
    return re.sub(pattern, lambda m: m[1] if m[1] is not None else re.sub(r'[^\n]', ' ', m[2]), s)

CALLS = load('calls.json')
TABLES = load('tables.json')
JOBS = load('jobs.json')['jobs']
VERBS = 'Get|Post|Put|Patch|Delete|Head|Options|All'
# Composite route factories in this tree take literal method/path arguments or
# contain their own verb. Retain the factory source, do not trust stored census.
FACTORIES = {}
for p, source in SOURCES.items():
    if not p.startswith('backend/src/') or '.spec.' in p or '/testing/' in p:
        continue
    s = strip_comments(source)
    for m in re.finditer(r'export\s+(?:function\s+(\w+)|const\s+(\w+)\s*=)', s):
        end = re.search(r'\nexport\s', s[m.end():])
        body = s[m.end():m.end() + end.start()] if end else s[m.end():]
        if 'applyDecorators(' in body and re.search(r'\b(?:' + VERBS + r')\(', body):
            FACTORIES[m[1] or m[2]] = (p, m.start(), body)

ROUTES = []
UNRESOLVED = []
for p, source in SOURCES.items():
    if not p.startswith('backend/src/') or '.spec.' in p or '/testing/' in p:
        continue
    s = strip_comments(source)
    cm = re.search(r'@Controller\(\s*(?:([\'\"])(.*?)\1\s*,?\s*)?\)', s)
    if '@Controller' not in s:
        continue
    if not cm:
        UNRESOLVED.append(p)
        continue
    prefix = cm[2] or ''
    for m in re.finditer(r'@(' + VERBS + r')\(\s*(?:([\'\"])(.*?)\2)?\s*\)', s):
        ROUTES.append({'method': m[1].upper(), 'path': '/api/v1/' + '/'.join(filter(None, (prefix.strip('/'), (m[3] or '').strip('/')))), 'evidence': evidence(p, source, m.start()), 'kind': 'direct'})
    for name, (fp, pos, body) in FACTORIES.items():
        for use in re.finditer(r'@' + re.escape(name) + r'\(([^\n]*)', s):
            # Only fixed literal paths are accepted automatically. A parameterized
            # factory remains an explicit unresolved observation for manual review.
            routes = list(re.finditer(r'\b(' + VERBS + r')\(\s*([\'\"])(.*?)\2\s*\)', body))
            if not routes:
                UNRESOLVED.append(p + ' via ' + name)
            for route in routes:
                ROUTES.append({'method': route[1].upper(), 'path': '/api/v1/' + '/'.join(filter(None, (prefix.strip('/'), route[3].strip('/')))), 'evidence': evidence(p, source, use.start()), 'factory': evidence(fp, SOURCES[fp], pos), 'kind': 'composite'})

def matching(method, path):
    target = canon(path).split('/')
    result = []
    for r in ROUTES:
        parts = canon(r['path']).split('/')
        if r['method'] not in (method, 'ALL') or len(parts) != len(target):
            continue
        if all(a == b or a == ':param' for a, b in zip(parts, target)):
            result.append(r)
    return result

# Extract actual transport expressions, resolving file-local route constants.
TRANSPORTS = []
for p, source in SOURCES.items():
    if not p.startswith('apps/portal/src/') or re.search(r'\.(test|spec)\.', p):
        continue
    s = strip_comments(source)
    constants = dict((m[1], m[3]) for m in re.finditer(r'\bconst\s+(\w+)\s*=\s*([\'\"`])([^\n]*?)\2', s))
    for m in re.finditer(r'\b(?:backendApi|apiClient|api)\.(get|post|put|patch|delete)\b', s):
        pos = m.end()
        while pos < len(s) and s[pos].isspace(): pos += 1
        if pos < len(s) and s[pos] == '<':
            depth = 1
            pos += 1
            while pos < len(s) and depth:
                if s[pos] == '<': depth += 1
                if s[pos] == '>': depth -= 1
                pos += 1
        while pos < len(s) and s[pos].isspace(): pos += 1
        if pos >= len(s) or s[pos] != '(':
            continue
        pos += 1
        while pos < len(s) and s[pos].isspace(): pos += 1
        if s[pos:pos+1] not in ("'", '"', '`'):
            continue
        quote = s[pos]
        end = pos + 1
        while end < len(s) and (s[end] != quote or s[end - 1] == '\\'): end += 1
        path = s[pos+1:end]
        for key, value in constants.items():
            path = path.replace('${' + key + '}', value)
        if not path.startswith('/'):
            continue
        path = path if path.startswith('/api/v1/') else '/api/v1' + path
        funcs = list(re.finditer(r'(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*[<(]', s[:m.start()]))
        TRANSPORTS.append({'method': m[1].upper(), 'path': path, 'wrapper': funcs[-1][1] if funcs else '(module callback)', 'evidence': evidence(p, source, m.start())})

# Reverse import graph. Each edge is a real import/export declaration, not an
# operation-name hit. Consumer lines stay source-bound in the evidence.
IMPORTERS = collections.defaultdict(list)
for p, source in SOURCES.items():
    if not p.startswith('apps/portal/src/') or re.search(r'\.(test|spec)\.', p):
        continue
    for m in re.finditer(r'(?:import|export)\s+[\s\S]*?\bfrom\s*[\'\"]([^\'\"]+)[\'\"]', strip_comments(source)):
        imp = m[1]
        if imp.startswith('@/'):
            target = ROOT / 'apps/portal/src' / imp[2:]
        elif imp.startswith('.'):
            target = ROOT / p
            target = target.parent / imp
        else:
            continue
        target = str(target.resolve().relative_to(ROOT))
        for possible in (target, target + '.ts', target + '.tsx', target + '/index.ts', target + '/index.tsx'):
            if possible in SOURCES:
                IMPORTERS[possible].append({'importer': p, **evidence(p, source, m.start())})
                break

def imports_for(p, limit=6):
    found, seen, queue = [], {p}, [(p, [])]
    while queue:
        current, chain = queue.pop(0)
        for edge in IMPORTERS[current]:
            q = edge['importer']
            if q in seen: continue
            seen.add(q)
            new = chain + [edge]
            if q.endswith('.tsx'):
                found.append(new)
            elif len(new) < limit:
                queue.append((q, new))
    return found

CANDIDATES = {}
for collection in ('missing_from_route_census', 'raw_literal_missing_candidates', 'missing_handler_bindings'):
    for r in CALLS[collection]:
        binding = r['binding']
        CANDIDATES.setdefault(binding, []).append({'collection': collection, 'locations': [x['location'] for x in r.get('call_sites', [])] or [r['location']]})

NO_WRITER = [r for r in TABLES['models'] if r['classification'] == 'read-no-detected-writer']
WRITER_SOURCES = {}
for p, source in SOURCES.items():
    if p.startswith(('apps/', 'features/', 'docs/')):
        continue
    s = strip_comments(source)
    if p.endswith('.sql'):
        s = re.sub(r'--[^\n]*', lambda m: ' ' * len(m[0]), s)
    WRITER_SOURCES[p] = s

def writer_observations(row):
    names = set((row['model'], row['table']))
    name = '(?:' + '|'.join(re.escape(n) for n in names) + ')'
    observations, refs = [], []
    for p, s in WRITER_SOURCES.items():
        source = SOURCES[p]
        if not any(n in source for n in names):
            continue
        # Keep all name references, including tests and seed fixtures. A fixture
        # writer disproves literal no-writer, not a missing product ceremony.
        for m in re.finditer(r'\b' + name + r'\b', source):
            refs.append(evidence(p, source, m.start()))
        patterns = [
            ('sql-insert', r'\bINSERT\s+INTO\s+(?:"?\w+"?\.)?"?' + name + r'"?\b'),
            ('sql-update', r'\bUPDATE\s+(?:"?\w+"?\.)?"?' + name + r'"?\s+SET\b'),
            ('prisma', r'\.' + name + r'\s*\.\s*(?:createManyAndReturn|createMany|create|upsert|updateMany|update)\s*\('),
            ('supabase', r'\.from\s*\(\s*[\'\"]' + name + r'[\'\"]\s*\)\s*\.(?:insert|upsert|update)\s*\('),
            ('fixture-helper', r'\b(?:seed|seedRow|insertRow|createRow)\s*\(\s*[\'\"]' + name + r'[\'\"]'),
        ]
        for mechanism, pattern in patterns:
            for m in re.finditer(pattern, s, re.I if mechanism.startswith('sql') else 0):
                kind = 'test-only fixture' if re.search(r'(?:\.spec\.|\.test\.|/tests/|/test/|/testing/|fixture|e2e-principals)', p) else 'migration seed/function' if p.startswith('supabase/migrations/') else 'edge function' if p.startswith('supabase/functions/') else 'provisioning script' if p.startswith(('scripts/', 'deploy/', 'backend/scripts/')) else 'backend runtime'
                observations.append({'kind': kind, 'mechanism': mechanism, **evidence(p, source, m.start())})
    return observations, refs

if '--inventory' in sys.argv:
    print('ROUTE_FACTORIES ' + json.dumps(FACTORIES, default=str))
    print('UNRESOLVED_CONTROLLERS ' + json.dumps(UNRESOLVED))
    for binding in CANDIDATES:
        method, path = binding.split(' ', 1)
        print('HANDLER ' + json.dumps({'binding': binding, 'matches': matching(method, path)}))
    for r in CALLS['enabled_zero_operation_name_refs']:
        hits = [c for c in TRANSPORTS if c['method'] == r['method'] and canon(c['path']) == canon(r['path'])]
        print('SCREEN ' + json.dumps({'operation': r['operation'], 'binding': r['binding'], 'calls': hits}))
    for row in NO_WRITER:
        obs, refs = writer_observations(row)
        print('WRITER ' + json.dumps({'model': row['model'], 'observations': obs, 'references': len(refs)}))

if '--screen-consumers' in sys.argv:
    for row in CALLS['enabled_zero_operation_name_refs']:
        hits = [c for c in TRANSPORTS if c['method'] == row['method'] and canon(c['path']) == canon(row['path'])]
        uses = []
        for c in hits:
            p = c['evidence']['location'].rsplit(':', 1)[0]
            symbol = c['wrapper']
            for edge in IMPORTERS[p]:
                q = edge['importer']
                for m in re.finditer(r'\b' + re.escape(symbol) + r'\s*\(', strip_comments(SOURCES[q])):
                    uses.append(evidence(q, SOURCES[q], m.start()))
        print(row['operation'] + ' ' + json.dumps(uses))

def E(loc):
    p, line = loc.rsplit(':', 1)
    assert '/.env' not in p and not p.startswith('/')
    source = SOURCES.get(p)
    if source is None:
        source = (ROOT / p).read_text()
    return {'location': loc, 'line': source.splitlines()[int(line) - 1].strip()}

def counts(rows):
    return dict(sorted(collections.Counter(r['result'] for r in rows).items()))

def original_job_evidence(job):
    p = str(OUT.relative_to(ROOT) / 'jobs.json')
    s = (ROOT / p).read_text()
    pos = s.index('"title": ' + json.dumps(job['title'], ensure_ascii=False))
    return evidence(p, s, pos)

def consumers(call):
    p = call['evidence']['location'].rsplit(':', 1)[0]
    symbol = call['wrapper']
    result = []
    for edge in IMPORTERS[p]:
        q = edge['importer']
        source = SOURCES[q]
        s = strip_comments(source)
        for m in re.finditer(r'\b' + re.escape(symbol) + r'\s*\(|mutationFn:\s*' + re.escape(symbol) + r'\b', s):
            result.append({'import': edge, 'use': evidence(q, source, m.start())})
    return result

def generate():
    decisions = load('recheck-decisions.json')
    handlers = []
    for binding, origins in CANDIDATES.items():
        method, path = binding.split(' ', 1)
        matches = matching(method, path)
        locations = sorted({l for o in origins for l in o['locations']})
        row = {'binding': binding, 'stored_candidates': origins,
               'result': 'has_handler' if matches else 'confirmed_missing',
               'handler_evidence': matches, 'call_evidence': [E(l) for l in locations],
               'meaning': 'Source declaration only; guards, module registration and runtime availability are separate.' if matches else 'No same-method product handler declaration matches after current prefixes/empty controllers/parameter routes and composite factories are inspected. Not a runtime 404 assertion.'}
        if 'support-elevation' in path:
            row['registration_caveat'] = E('backend/src/auth/browser-support-elevation.controller.ts:38')
        handlers.append(row)
    screens = []
    for row in CALLS['enabled_zero_operation_name_refs']:
        op = row['operation']
        hits = [c for c in TRANSPORTS if c['method'] == row['method'] and canon(c['path']) == canon(row['path'])]
        result = {'operation': op, 'binding': row['binding'], 'requirement': row['release']['requirement'],
                  'controller': row['controller'], 'calls': hits}
        if op in decisions['screen_overrides']:
            review = decisions['screen_overrides'][op]
            result.update(result=review['result'], wrapper=review['wrapper'], reason=review['note'],
                          evidence=[E(review['call'])] + [E(l) for l in review['trace']])
        elif op in decisions['no_call_operations']:
            assert not hits, op
            result.update(result='no_call', reason=decisions['no_call_operations'][op],
                          evidence=[r['evidence'] for r in matching(row['method'], row['path'])])
        else:
            assert hits, op
            uses = [u for c in hits for u in consumers(c)]
            if op in decisions['callback_consumers']:
                uses.append({'use': E(decisions['callback_consumers'][op]), 'kind': 'reviewed callback/hook (barrel imports may intervene)'})
            direct = any(c['evidence']['location'].split(':')[0].endswith('.tsx') for c in hits)
            assert uses or direct, ('untraced wrapper', op)
            result.update(result='calls_api', wrapper=hits[0]['wrapper'], consumers=uses,
                          evidence=[c['evidence'] for c in hits],
                          reason='Current component/hook import and invocation or mutation callback resolves to this transport; not a generated-name match. No runtime/admission assertion.')
        screens.append(result)
    writers = []
    for row in NO_WRITER:
        observations, refs = writer_observations(row)
        # Positive insertion evidence is enough to refute a literal no-writer.
        # Rejected update probes are retained as observations, never sole proof.
        insertions = [o for o in observations if o['mechanism'] in ('sql-insert', 'prisma', 'supabase', 'fixture-helper')]
        result = 'has_writer' if insertions else 'unchecked'
        writers.append({'model': row['model'], 'schema': row['schema'], 'table': row['table'],
                        'result': result, 'writers': insertions, 'other_write_observations': [o for o in observations if o not in insertions],
                        'reader': E(row['reads'][0]['location']),
                        'source_reference_count': len(refs), 'source_references': refs,
                        'production_creator_confirmed': any(o['kind'] not in ('test-only fixture', 'migration seed/function') for o in insertions),
                        'reason': 'Literal writer found. Test fixtures do NOT supply a governed product lifecycle, and no fixture was executed.' if insertions else 'Text scan completed, semantic writer review NOT completed: indirect SQL, aliases, generic fixtures, functions/triggers and upstream provisioning still require tracing. This is not a no-writer finding.'})
    hm = {r['binding']: r for r in handlers}
    sm = {r['operation']: r for r in screens}
    wm = {r['model']: r for r in writers}
    jobs = []
    owner_models = {'jurisdiction_profiles', 'privacy_legal_holds', 'security_retention_policies',
                    'tenant_cancellation_policies', 'alumni_directory_disclosure_policies',
                    'competency_assessor_qualifications', 'webhook_retention_policies',
                    'job_retention_policies', 'provider_operation_decisions', 'provider_callback_accounts',
                    'payroll_payee_accounts', 'alumni_cost_owner_approvals'}
    module_questions = {
        'admission_policy_versions': ('features/feature-04-admissions.md:183', 'Which governed configuration operation materializes the school-supplied admission policy versions consumed by decisions and offers?'),
        'admission_expiry_policy_versions': ('features/feature-04-admissions.md:136', 'Which existing configuration authority and operation publishes the expiry-policy version consumed by the expiry worker?'),
        'admission_capacity_versions': ('features/feature-04-admissions.md:121', 'Which versioned programme-capacity configuration contract feeds admission_capacity_versions without duplicating authoritative reservations?'),
        'admission_lead_policies': ('features/feature-04-admissions.md:181', 'Which approved lead-policy provisioning contract supplies this store while the paused public lead path stays denied?'),
        'boarding_welfare_assignments': ('features/feature-06-boarding.md:220', 'Which purpose-scoped assignment issuer materializes the welfare audiences already required by the boarding spec?'),
        'boarding_placement_assignments': ('features/feature-06-boarding.md:106', 'Which governed house/placement assignment contract supplies the current resource relationship without granting authority from a role label?'),
        'conduct_purpose_grants': ('features/feature-60-conduct-due-process.md:110', 'Which grant issuer creates/revokes the exact conduct purpose partitions without treating general case access as authority?'),
        'conduct_safety_assignments': ('features/feature-60-conduct-due-process.md:104', 'Which assignment issuer persists current independent safety authority for protective measures under school policy?'),
        'tertiary_attendance_capability_grants': ('features/feature-85-tertiary-attendance-capture.md:171', 'Which principal-capability issuer materializes the exact offering/session attendance grant after aggregate reconciliation?'),
        'tertiary_attendance_policy_rules': ('features/feature-85-tertiary-attendance-capture.md:97', 'Which canonical versioned attendance-policy aggregate supplies course rules without creating an unreviewed duplicate school-attendance aggregate?'),
        'competency_rule_versions': ('features/feature-91-tvet-competency.md:293', 'Which programme/accreditor-rule upstream operation materializes competency_rule_versions rather than having the unit editor invent rules?'),
    }
    for j in JOBS:
        jid, title = j['id'], j['title']
        item = {'id': jid, 'title': title, 'priority': j['priority'], 'requirement_rows': j['requirement_rows'],
                'first_school': bool(j['requirement_rows']) and any(r in {s['requirement'] for s in screens} for r in j['requirement_rows']),
                'evidence': [original_job_evidence(j)], 'confidence': 'provisional', 'question': None}
        model = next((m for m in wm if title.startswith('Supply the governed ' + m + ' lifecycle') or title.startswith('Resolve external ownership of ' + m)), None)
        op = title.removeprefix('Trace portal reachability for ') if title.startswith('Trace portal reachability for ') else None
        binding = title.removeprefix('Resolve portal binding ') if title.startswith('Resolve portal binding ') else None
        if model:
            w = wm[model]
            item['writer_result'] = w['result']
            item['production_creator_confirmed'] = w['production_creator_confirmed']
            item['evidence'].append(w['reader'])
            item['evidence'].extend(w['writers'][:1])
        if op:
            item['screen_result'] = sm[op]['result']
            item['evidence'].extend(sm[op]['evidence'])
        if binding:
            item['handler_result'] = hm[binding]['result']
            item['evidence'].extend(hm[binding]['call_evidence'][:1])
        if jid in decisions['waits']:
            item.update(group='waits', dependency=decisions['waits'][jid], confidence='task-supplied running dependency',
                        reason='The assigned task names this job as already running tonight. No independent scheduler state was queried; wait for its receipt rather than duplicate it.')
        elif op and sm[op]['result'] == 'calls_api':
            item.update(group='disproved', confidence='source-confirmed', reason='The name-only alleged screen gap is refuted by the existing component/wrapper transport chain; no duplicate UI is required.')
        elif model and wm[model]['production_creator_confirmed']:
            item.update(group='disproved', confidence='source-confirmed', reason='An existing non-test release-evidence tooling producer refutes the alleged absent lifecycle writer; this does not prove a populated database or valid release evidence.')
        elif jid in decisions['ready']:
            ready = decisions['ready'][jid]
            assert op and sm[op]['result'] == 'no_call'
            item.update(group='ready', confidence='source-and-spec-confirmed', action=ready['action'], reason='The missing UI call is confirmed and existing spec/controller defines the actor, scope and versioned transition. Build work only: no activation or production authorization.')
            item['spec_evidence'] = [E(l) for l in ready['spec']]
            item['authority_evidence'] = [E(l) for l in ready['authority']]
        elif jid == 'J007':
            item.update(group='ready', confidence='authorized evidence-only work', first_school=False,
                        action='Use this follow-up for the full route/screen recheck; finish the explicitly unchecked writer semantics before builder dispatch.',
                        reason='Evidence repair, not a product build or an authority decision; this task is executing that scope.')
            item['spec_evidence'] = [E('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:13561')]
            item['authority_evidence'] = [E('AGENTS.md:1')]
        elif jid in ('J005', 'J008', 'J009', 'J010') or 'Provide approved authority for ' in title or model in owner_models:
            capability = title.removeprefix('Provide approved authority for ')
            question = f'Which exact principals, scope and delegation/revocation ceremony are approved for {capability} outside the current closed first-school grants?'
            if jid == 'J005': question = 'Is an operator-only commercial-offer prerequisite ceremony admitted, and which separate principals may draft and independently approve it?'
            if jid == 'J008': question = 'Should the deferred mean-score and transcript-request product be enabled, reused through existing registrar journeys, or retired?'
            if jid == 'J009': question = 'Which later communication profile and audience-authoring authority are approved for the purpose-bound dispatch audience?'
            if jid == 'J010': question = 'Which competent school authority may sign the communication quiet-hours policy in the proposed later profile?'
            if model: question = f'Which competent authority and approved legal/product policy may supply {model}, without a compiled default or inferred grant?'
            item.update(group='needs_owner', question=question, reason='An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.')
            if title.startswith('Provide approved authority for '):
                ref = 'backend/src/university/university-research-capability.service.ts:32' if capability.startswith('research.') else 'backend/src/auth/role-grants/role-grant-module-adapters.ts:180' if capability.startswith(('saas.', 'school.', 'staff.school.', 'tenant.')) else 'backend/src/auth/role-grants/role-grant-module-adapters.ts:195'
                item['evidence'].append(E(ref))
        else:
            question = f'Which canonical producer and lifecycle contract owns {model}, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?' if model else f'Which existing operation should replace or receive the call in {title}, preserving the currently approved response and authority contract?'
            if op: question = 'Should the platform administrator invitation UI reuse the existing identity invitation ceremony or bind this separate tenant-specific operation?'
            if jid == 'J004': question = 'Which canonical assessment/publication policy store and signer contract must the grade journey consume?'
            if jid == 'J006': question = 'Does the staff grade table consume the legacy GET grades reader or the academic-publication projection, and what paging/response contract replaces grades/list?'
            if model in module_questions:
                loc, question = module_questions[model]
                item['spec_context'] = E(loc)
            item.update(group='needs_architecture', question=question,
                        reason='Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.')
        jobs.append(item)
    groups = ('disproved', 'ready', 'needs_owner', 'needs_architecture', 'waits')
    totals = {g: sum(j['group'] == g for j in jobs) for g in groups}
    ready_jobs = sorted([j for j in jobs if j['group'] == 'ready'], key=lambda j: (not j['first_school'], j['priority'], j['id']))
    report = {'verdict': 'PARTIAL', 'commits': [], 'handlers': counts(handlers), 'screens': counts(screens), 'writers': counts(writers), 'jobs': totals,
              'ready_first_ten': [{'id': j['id'], 'title': j['title']} for j in ready_jobs[:10]],
              'open_questions': ['Writer semantic review remains incomplete: see the exact unchecked list in writers-rechecked.json. Text scans alone are not no-writer proofs.', 'One attendance-session list wrapper has no traced component consumer.', 'Engineering buckets with unchecked writer evidence remain provisional; do not dispatch them as confirmed gaps.', 'Running dependency names come from the assigned brief, not a live scheduler query.']}
    common = {'source_base': BASE, 'scope': decisions['scope']}
    outputs = {
        'handlers-rechecked.json': {**common, 'counts': counts(handlers), 'candidates': handlers,
            'routing_context': {'global_prefix': E('backend/src/app-setup.ts:158'), 'runtime_uri_versioning': 'No enableVersioning call in production backend source; Swagger setVersion is document metadata, not route versioning.', 'unresolved_controller_prefixes': UNRESOLVED,
                'composites': 'All exported applyDecorators factories inspected for HTTP verbs; no route-bearing factory was found. LocalePolicySchoolRoutes/Read/Write compose admission/capability/Swagger, not the path or HTTP verb.', 'composite_evidence': [E('backend/src/locale-policy/locale-policy-route.decorators.ts:39'), E('backend/src/locale-policy/locale-policy-route.decorators.ts:57')], 'declaration_count': len(ROUTES)}},
        'screens-rechecked.json': {**common, 'counts': counts(screens), 'candidates': screens, 'limits': 'No browser run or route-admission proof. calls_api means source component/hook wiring, not success under the deployed profile. no_call is a current portal-source finding, not all native clients.'},
        'writers-rechecked.json': {**common, 'counts': counts(writers), 'rechecked': sum(w['result'] != 'unchecked' for w in writers), 'unchecked': [w['model'] for w in writers if w['result'] == 'unchecked'], 'candidates': writers,
            'search_scope': sorted({p.split('/')[0] + '/' + p.split('/')[1] for p in WRITER_SOURCES}),
            'limits': 'All 131 were text-scanned including migrations/functions, provisioning and fixtures. Only positive concrete writer observations were semantically classified; the remainder are explicitly unchecked, not absent. Neither schema declarations nor rejected update probes prove successful creation. No fixture, migration or product test was executed.'},
        'jobs-sorted.json': {**common, 'verdict': 'PARTIAL', 'counts': totals, 'jobs': jobs,
            'limitations': report['open_questions'], 'running_dependencies_source': 'Assigned task, jobs grouping clause: enrolment store move; release catalogue pass; quiz stack decision. Names only; no live-state lookup.'},
        'recheck-report.json': report,
    }
    lines = [f'{g}: {totals[g]}' for g in groups]
    lines += ['', '# Sorted proposed jobs (PARTIAL)', '', 'Static source evidence only. Existing audit artifacts are preserved. All jobs occur exactly once. Ready means bounded implementation or evidence work, not release admission. Unchecked writer rows make their engineering buckets provisional; those are NOT confirmed product gaps. Test-only fixtures refute literal no-writer but do not create a product lifecycle. Running dependencies are task-supplied names, not independently observed scheduler state.', '', '## Ready — first-school rows first']
    ordered = ready_jobs + [j for g in ('disproved', 'needs_owner', 'needs_architecture', 'waits') for j in jobs if j['group'] == g]
    previous = 'ready'
    for j in ordered:
        if j['group'] != previous:
            lines += ['', '## ' + j['group']]
            previous = j['group']
        lines += ['', f"### {j['id']} — {j['title']}", '', f"Group: {j['group']}; confidence: {j['confidence']}; rows: {', '.join(j['requirement_rows']) or 'unassigned'}.", j['reason']]
        if j.get('action'): lines.append('Action: ' + j['action'])
        if j['question']: lines.append('One question: ' + j['question'])
        if j.get('dependency'): lines.append('Waits for: ' + j['dependency'])
        for ev in j['evidence'] + j.get('spec_evidence', []) + j.get('authority_evidence', []) + ([j['spec_context']] if j.get('spec_context') else []):
            lines.append(f"- {ev['location']} — {ev['line']}")
    outputs['jobs-sorted.md'] = '\n'.join(lines) + '\n'
    return outputs

def validate(outputs):
    h, s, w, j = (outputs[n]['candidates' if n != 'jobs-sorted.json' else 'jobs'] for n in ('handlers-rechecked.json', 'screens-rechecked.json', 'writers-rechecked.json', 'jobs-sorted.json'))
    assert len(h) == len(CANDIDATES) and {r['binding'] for r in h} == set(CANDIDATES)
    assert len(s) == len(CALLS['enabled_zero_operation_name_refs']) == 48
    assert {r['operation'] for r in s} == {r['operation'] for r in CALLS['enabled_zero_operation_name_refs']}
    assert len(w) == len(NO_WRITER) == 131 and {r['model'] for r in w} == {r['model'] for r in NO_WRITER}
    assert len(j) == len(JOBS) == 203 and len({r['id'] for r in j}) == 203
    assert {r['id'] for r in j} == {r['id'] for r in JOBS}
    assert sum(outputs['jobs-sorted.json']['counts'].values()) == 203
    assert not UNRESOLVED, UNRESOLVED
    def citations(value):
        if isinstance(value, dict):
            if 'location' in value and 'line' in value:
                assert E(value['location'])['line'] == value['line'], value
            for child in value.values(): citations(child)
        elif isinstance(value, list):
            for child in value: citations(child)
    citations(outputs)
    for row in s:
        if row['result'] == 'calls_api': assert row['wrapper'] and row['evidence']
    for row in j:
        if row['group'] == 'ready': assert row['spec_evidence'] and row['authority_evidence']
        if row['group'] in ('needs_owner', 'needs_architecture'): assert row['question'].endswith('?')
    # Source base remains immutable. This refuses changed original audit files
    # and all changes outside this lane, including any product-code mutation.
    changed = subprocess.check_output(['git', 'diff', '--name-status', BASE, '--'], cwd=ROOT, text=True).splitlines()
    lane = str(OUT.relative_to(ROOT)) + '/'
    for line in changed:
        status, path = line.split('\t', 1)
        assert status == 'A' and path.startswith(lane), line
    originals = subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', BASE, '--', lane], cwd=ROOT, text=True).splitlines()
    for p in originals:
        prior = subprocess.check_output(['git', 'show', BASE + ':' + p], cwd=ROOT)
        assert prior == (ROOT / p).read_bytes(), p

if '--write' in sys.argv or '--check' in sys.argv:
    outputs = generate()
    validate(outputs)
    for name, value in outputs.items():
        content = value if isinstance(value, str) else json.dumps(value, indent=2, ensure_ascii=False) + '\n'
        if '--write' in sys.argv:
            # Only these new evidence targets; refusal for any original filename.
            assert name in ('handlers-rechecked.json', 'screens-rechecked.json', 'writers-rechecked.json', 'jobs-sorted.json', 'jobs-sorted.md', 'recheck-report.json')
            (OUT / name).write_text(content)
        else:
            assert (OUT / name).read_text() == content, ('stale evidence', name)
    print('RECHECK_COVERAGE handlers=' + str(len(CANDIDATES)) + ' screens=48 writers=131 jobs=203 unique_and_complete=true')
    print('RECHECK_ORIGINALS unchanged=true product_changes=0')
    print('RECHECK_RESULT ' + json.dumps(outputs['recheck-report.json'], ensure_ascii=False, separators=(',', ':')))
    print('RECHECK_DOCUMENT_VALIDATION PASS (source citations, exact partitions, original preservation; no product tests run)')
