#!/usr/bin/env python3
"""Read-only product census. Writes only this evidence directory; no network or app imports."""
from pathlib import Path
import collections
import hashlib
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
TRACKED = subprocess.check_output(['git', 'ls-files'], cwd=ROOT, text=True).splitlines()
CACHE = {}
def text(path):
    if path not in CACHE:
        CACHE[path] = (ROOT / path).read_text(errors='replace')
    return CACHE[path]
def clean(value):
    # Preserve offsets, newlines, quoted strings and SQL/template literals.
    pattern = r"('(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`)|(/\*[\s\S]*?\*/|//[^\n]*)"
    return re.sub(pattern, lambda m: m[1] if m[1] else re.sub(r'[^\n]', ' ', m[2]), value)
def line(value, pos):
    return value.count('\n', 0, pos) + 1
def loc(path, pos):
    return f'{path}:{line(text(path), pos)}'
def excluded(path):
    return bool(re.search(r'(?:^|/)(?:__tests__|tests|test|fixtures|__fixtures__|node_modules|dist|generated)(?:/|$)|\.(?:spec|test|spec-helper)\.|(?:^|/)(?:seed[^/]*)(?:/|\.)', path))
def dump(name, value):
    (OUT / name).write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')
def md(name, value):
    (OUT / name).write_text(value.rstrip() + '\n')
def literals(value):
    return [m[1] or m[2] for m in re.finditer(r"'([^'\n]+)'|\"([^\"\n]+)\"", value)]
def canon(path):
    path = re.sub(r'\{[^}]+\}|:[A-Za-z_][A-Za-z_0-9]*|\$\{[^}]+\}', ':param', path)
    path = path.split('?', 1)[0].split('#', 1)[0]
    return path.rstrip('/') or '/'
BACKEND = [p for p in TRACKED if p.startswith('backend/') and p.endswith(('.ts', '.js', '.mjs')) and not excluded(p)]
EDGE = [p for p in TRACKED if p.startswith('supabase/functions/') and p.endswith(('.ts', '.sql')) and not excluded(p)]
MIGRATIONS = [p for p in TRACKED if re.fullmatch(r'supabase/migrations/[^/]+\.sql', p)]
PORTAL = [p for p in TRACKED if p.startswith('apps/portal/src/') and p.endswith(('.ts', '.tsx')) and not excluded(p) and '/integrations/supabase/' not in p]
SOURCE = {p: clean(text(p)) for p in BACKEND + EDGE}
SCHEMA = text('backend/prisma/schema.prisma')
models = []
by_name = {}
by_table = collections.defaultdict(list)
for match in re.finditer(r'^model\s+(\w+)\s*\{([\s\S]*?)^\}', SCHEMA, re.M):
    name, body = match.groups()
    mapped = re.search(r'@@map\("([^"]+)"\)', body)
    namespace = re.search(r'@@schema\("([^"]+)"\)', body)
    row = dict(model=name, table=mapped[1] if mapped else name, schema=namespace[1] if namespace else 'public', schema_location=f'backend/prisma/schema.prisma:{line(SCHEMA, match.start())}', reads=[], writes=[], deletes=[], migration_writes=[], edge_writes=[], references=[])
    models.append(row)
    by_name[name] = row
    by_name[name[0].lower() + name[1:]] = row
    by_table[row['table']].append(row)
# Direct delegates, including transaction variables; intentionally do not assert alias dataflow.
delegate = re.compile(r'(?:\.|\[\s*[\'\"])([A-Za-z_]\w*)(?:[\'\"]\s*\])?\s*\.\s*(findUniqueOrThrow|findFirstOrThrow|findUnique|findFirst|findMany|count|aggregate|groupBy|createManyAndReturn|createMany|create|upsert|updateManyAndReturn|updateMany|update|deleteMany|delete)\s*(?:<[^;\n]*?>)?\s*\(')
write_ops = {'create','createMany','createManyAndReturn','upsert','update','updateMany','updateManyAndReturn'}
read_ops = {'findUnique','findUniqueOrThrow','findFirst','findFirstOrThrow','findMany','count','aggregate','groupBy'}
for path, source in SOURCE.items():
    for match in delegate.finditer(source):
        row = by_name.get(match[1])
        if row is None:
            continue
        kind = 'writes' if match[2] in write_ops else 'reads' if match[2] in read_ops else 'deletes'
        entry = dict(location=loc(path,match.start()), operation=match[2], mechanism='prisma-delegate')
        row[kind].append(entry)
        if path in EDGE and kind == 'writes': row['edge_writes'].append(entry)
# Raw SQL DML, reads, and provider from(table) reads/writes. SQL migration function bodies
# are potential writers, not proof that a trigger is reachable or that a row exists.
sql_re = re.compile(r'\b(INSERT\s+INTO|UPDATE|MERGE\s+INTO|FROM|JOIN)\s+(?:ONLY\s+)?(?:(?:"?(\w+)"?)\s*\.\s*)?"?(\w+)"?', re.I)
for path in BACKEND + EDGE + MIGRATIONS:
    source = SOURCE.get(path, text(path))
    if path in MIGRATIONS:
        source = re.sub(r'--[^\n]*|/\*[\s\S]*?\*/',lambda m: re.sub(r'[^\n]',' ',m[0]),source)
    for match in sql_re.finditer(source):
        operation, namespace, table = match.groups()
        for row in by_table.get(table, []):
            if namespace and namespace not in (row['schema'],): continue
            is_write = operation.upper().startswith(('INSERT','UPDATE','MERGE'))
            if path in MIGRATIONS and not is_write: continue
            kind = 'migration_writes' if path in MIGRATIONS else 'writes' if is_write else 'reads'
            entry = dict(location=loc(path,match.start()),operation=operation.upper(),mechanism='sql-literal-potential' if path in MIGRATIONS else 'sql-literal')
            if entry not in row[kind]: row[kind].append(entry)
            if path in EDGE and is_write: row['edge_writes'].append(entry)
    if path in EDGE + BACKEND:
        for match in re.finditer(r'\.from\(\s*[\'\"](\w+)[\'\"]\s*\)([\s\S]{0,300}?)\.(select|insert|upsert|update|delete)\s*\(', source):
            for row in by_table.get(match[1], []):
                kind = 'writes' if match[3] in ('insert','upsert','update') else 'deletes' if match[3]=='delete' else 'reads'
                entry = dict(location=loc(path,match.start()),operation=match[3],mechanism='provider-from')
                row[kind].append(entry)
                if path in EDGE and kind == 'writes': row['edge_writes'].append(entry)
# Every model is searched by both model and mapped SQL name, independently of DML recognition.
name_re = re.compile(r'\b(?:'+'|'.join(sorted(set(by_name)|set(by_table),key=len,reverse=True))+r')\b')
for path, source in SOURCE.items():
    seen = set()
    for match in name_re.finditer(source):
        rows = [by_name[match[0]]] if match[0] in by_name else by_table.get(match[0], [])
        for row in rows:
            ident = row['model']
            if ident in seen: continue
            seen.add(ident)
            row['references'].append(dict(location=loc(path,match.start()), spelling=match[0]))
# Existing first-school call census is a hint for downstream operations, not fresh runtime evidence.
CALL_CENSUS = json.loads(text('docs/security/inventories/portal-release-calls.json'))
call_records = CALL_CENSUS.get('calls', CALL_CENSUS.get('findings', []))
if not call_records:
    for key, value in CALL_CENSUS.items():
        if isinstance(value,list) and value and isinstance(value[0],dict) and 'binding' in value[0]: call_records = value
CATALOGUE = json.loads(text('backend/operation-catalogue.json'))['operations']
OPENAPI = json.loads(text('backend/openapi.json'))
operations = []
for path, item in OPENAPI['paths'].items():
    for method, definition in item.items():
        if method.upper() not in ('GET','POST','PUT','PATCH','DELETE','OPTIONS','HEAD'): continue
        operations.append(dict(operation=definition.get('operationId'), method=method.upper(), path=path))
route_by_binding = {(x['method'],canon(x['path'])):x for x in CATALOGUE}
# Release entries have literal binding / requirement_id fields, regardless of surrounding helpers.
entries = text('backend/src/release-catalogue/release-catalogue.entries.ts')
release_entries = []
for match in re.finditer(r"binding:\s*'([^']+)'", entries):
    end = entries.find('\n  },',match.end())
    block = entries[match.start():end if end>=0 else match.end()+1500]
    req = re.search(r"requirement_id:\s*'([^']+)'",block)
    release_entries.append(dict(binding=match[1],requirement=req[1] if req else None,location=f'backend/src/release-catalogue/release-catalogue.entries.ts:{line(entries,match.start())}'))
PROFILE = text('docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md')
sections = {}
for label, start, end in [('A','### A.','### B.'),('B','### B.','### C.'),('C','### C.','### Control')]:
    sections[label] = set(re.findall(r'BP-[A-Z0-9-]+-\d{3}',PROFILE.split(start,1)[1].split(end,1)[0]))
def profile_for(reqs):
    found = sorted({key for key,ids in sections.items() if set(reqs)&ids})
    return found or ['outside-profile']
release_by_binding = {x['binding']:x for x in release_entries}
# Downstream dependency hints: backend read file's exported symbols -> controllers importing file.
for row in models:
    row['classification'] = 'read-no-detected-writer' if row['reads'] and not (row['writes'] or row['migration_writes']) else 'writer-detected' if row['writes'] or row['migration_writes'] else 'no-direct-read-detected'
    row['backend_read_files'] = sorted({x['location'].rsplit(':',1)[0] for x in row['reads'] if x['location'].startswith('backend/')})
    row['backend_write_files'] = sorted({x['location'].rsplit(':',1)[0] for x in row['writes'] if x['location'].startswith('backend/')})
    row['operation_hints'] = []
    for path in row['backend_read_files']:
        basename = Path(path).stem
        related = [path] + [p for p in BACKEND if p.endswith('.controller.ts') and basename in SOURCE[p]]
        for operation in CATALOGUE:
            if operation.get('source') in related:
                binding = operation['method']+' '+operation['path']
                req = release_by_binding.get(binding,{}).get('requirement')
                row['operation_hints'].append(dict(binding=binding,source=operation['source'],requirement=req))
    row['portal_hints'] = sorted({c['location'] for c in call_records if c.get('binding') in {o['binding'] for o in row['operation_hints']} and c.get('location')})
    row['empty_state'] = 'Conditional only: if empty, these reads return no rows/count zero, or fail their missing-record prerequisite. No database was queried; historical/provider/trigger data may exist. Exact school UX requires the listed downstream path to be traced.'
read_only = [r for r in models if r['classification']=='read-no-detected-writer']
# Capability vocabulary, all assertion/decorator literals, map sources and concrete module ports.
cap_paths = [p for p in BACKEND if p.startswith('backend/src/common/capabilities/') and p.endswith('.capabilities.ts')]
caps = {}
def cap_entry(value):
    return caps.setdefault(value,dict(capability=value,definitions=[],assertions=[],references=[],grant_evidence=[],status='unresolved',requirements=[],profile=['outside-profile']))
cap_pattern = re.compile(r"(?<![\w])(?:[a-z][a-z0-9_-]*(?:\.[a-z0-9_-]+)+|BP-[A-Z0-9-]+-\d{3}(?::APPROVE)?|[A-Z][A-Z0-9]+(?:_[A-Z0-9]+){1,})$")
for path in cap_paths:
    source = SOURCE[path]
    # Include literal values in capability vocabularies, excluding import paths and symbols/tokens.
    for match in re.finditer(r"['\"]([^'\"\n]+)['\"]",source):
        value=match[1]
        if cap_pattern.fullmatch(value) and ('.' in value or value.startswith('BP-') or re.search(r'(?m)^\s*\w+:\s*$',source[max(0,match.start()-70):match.start()])):
            entry=cap_entry(value)
            entry['definitions'].append(loc(path,match.start()))
assert_re = re.compile(r'(?:@(?:SchoolCapability|\w*(?:Capability|Permission)\w*)|\.(?:assertGranted|assertCapability|assertAuthorized|assertSchoolCapability|assertAny|requireCapability|requirePlatform|requireTenant|hasCapability|holdsOnSchool|holdsOnPlatform|holds|assert))\s*(?:<[^;]*?>)?\s*\(([^;]{0,1200}?)\)',re.S)
for path, source in SOURCE.items():
    if not path.startswith('backend/'): continue
    for match in assert_re.finditer(source):
        for value in literals(match[1]):
            if cap_pattern.fullmatch(value):
                entry=cap_entry(value)
                entry['assertions'].append(dict(location=loc(path,match.start()), expression=match[0][:400]))
# Literal references are retained for every vocabulary entry, with symbol use a separate limitation.
for path, source in SOURCE.items():
    if not path.startswith('backend/'): continue
    for match in re.finditer(r"['\"]([^'\"\n]+)['\"]",source):
        if match[1] in caps: caps[match[1]]['references'].append(loc(path,match.start()))
role_path='backend/src/auth/role-grants/first-school-role.catalogue.ts'
roles_source=SOURCE[role_path]
role_block=roles_source.split('export const ROLE_CAPABILITIES',1)[1].split('\n});',1)[0]
role_holders=collections.defaultdict(list)
for match in re.finditer(r'(\w+):\s*Object.freeze\(\[([\s\S]*?)\]',role_block):
    for value in literals(match[2]): role_holders[value].append(match[1])
for value,entry in caps.items():
    if value in role_holders:
        entry['grant_evidence'].append(dict(kind='role-catalogue',location=role_path+':183',holders=role_holders[value]))
        entry['status']='grant-source-detected'
    if value.startswith('BP-'): entry['requirements']=[value.split(':')[0]]
# Adapter maps establish actual list A translation, not merely empty legacy vocabulary maps.
adapter_path='backend/src/auth/role-grants/role-grant-module-adapters.ts'
adapter=SOURCE[adapter_path]
for match in re.finditer(r"'([^']+)'\s*:\s*(?:'([^']+)'|\[([^\]]*)\])",adapter):
    value=match[1]
    if value not in caps: continue
    reqs=([match[2]] if match[2] else literals(match[3]))
    if any(req in role_holders for req in reqs):
        caps[value]['grant_evidence'].append(dict(kind='role-adapter',location=loc(adapter_path,match.start()),requirements=reqs))
        caps[value]['requirements']=reqs
        caps[value]['status']='grant-source-detected'
# Strict closed-map proof for lifecycle and cohort: imported union vocabulary + concrete resolver.
for stem,map_name in [('tenancy-lifecycle','TENANCY_LIFECYCLE_LIST_A'),('cohort-profiles','COHORT_PROFILES_LIST_A')]:
    vocabulary=f'backend/src/common/capabilities/{stem}.capabilities.ts'
    if vocabulary not in SOURCE: continue
    start=adapter.find('export const '+map_name)
    end=adapter.find('\n});',start)
    mapped=set(re.findall(r"'([^']+)'\s*:",adapter[start:end]))
    for value in list(caps):
        entry=caps[value]
        if not any(d.startswith(vocabulary+':') for d in entry['definitions']): continue
        if value not in mapped and entry['status']!='grant-source-detected':
            entry['status']='no-grant-path-closed-map'
            entry['grant_evidence'].append(dict(kind='closed-adapter-miss',location=adapter_path+':'+str(line(adapter,start)), map=map_name,refusal=adapter_path+(':'+str(180) if stem=='tenancy-lifecycle' else ':'+str(195))))
# Empty maps and deny implementations are candidates until actual runtime use is manually traced.
for path in cap_paths:
    source=SOURCE[path]
    if re.search(r'(?:GRANTS|ROLE_GRANTS|CAPABILITY_GRANTS)[^=;]{0,350}=\s*(?:Object.freeze\()?\{\s*\}|(?:GRANTS)[^=;]{0,350}=\s*(?:Object.freeze\()?\[\s*\]',source):
        for entry in caps.values():
            if any(d.startswith(path+':') for d in entry['definitions']) and entry['status']=='unresolved':
                entry['status']='empty-map-candidate'
                entry['grant_evidence'].append(dict(kind='empty-map-needs-runtime-trace',location=path+':1'))
    for match in re.finditer(r"(?:'([^']+)'|([A-Z][A-Z_0-9]+))\s*:\s*\[\s*\]",source):
        value=match[1] or match[2]
        if value in caps and caps[value]['status']=='unresolved':
            caps[value]['status']='empty-map-candidate'
            caps[value]['grant_evidence'].append(dict(kind='empty-entry-needs-runtime-trace',location=loc(path,match.start())))
# Explicit profile crosswalk, only when the outcome is named, not substring inference.
profile_crosswalk={
'saas.catalog.manage':['BP-SAAS-CATALOG-001'],'saas.catalog.approve':['BP-SAAS-CATALOG-001'],'saas.trial.start':['BP-SAAS-TRIAL-001'],'saas.suspend':['BP-SAAS-SUSPEND-001'],'tenant.cancel':['BP-TENANT-CANCEL-001'],'tenant.delete':['BP-TENANT-DELETE-001'],'school.archive':['BP-SCHOOL-ARCHIVE-001'],
'school.rename':['BP-SCHOOL-RENAME-001'],'school.create':['BP-SCHOOL-CREATE-001'],'school.move':['BP-SCHOOL-MOVE-001'],'staff.school.transfer':['BP-STAFF-SCHOOL-TRANSFER-001'],'tenant.slug.claim':['BP-TENANT-SLUG-CLAIM-001'],'tenant.domain.claim':['BP-TENANT-DOMAIN-VERIFY-001'],
'finance.plan.referral.read':[], 'finance.export.generate':['BP-FIN-EXPORT-001'],'finance.export.retrieve':['BP-EXPORT-RETRIEVE-001'],
}
for value,entry in caps.items():
    if value in profile_crosswalk and not entry['requirements']: entry['requirements']=profile_crosswalk[value]
    entry['profile']=profile_for(entry['requirements'])
    entry['assertions']=list({json.dumps(x,sort_keys=True):x for x in entry['assertions']}.values())
no_grant=[e for e in caps.values() if e['status'].startswith('no-grant-path') and (e['assertions'] or len(e['references'])>len(e['definitions']))]
# Portal calls absent from backend route census. Distinguish missing from uncatalogued!
missing=[]
unresolved_calls=[]
seen=set()
for c in call_records:
    binding=c.get('binding')
    if not binding or ' ' not in binding:
        unresolved_calls.append(c)
        continue
    method,path=binding.split(' ',1)
    if (method,canon(path)) in route_by_binding: continue
    ident=(binding,c.get('location'))
    if ident in seen: continue
    seen.add(ident)
    # Wildcard or unresolved expressions cannot establish absence of a real handler.
    target=unresolved_calls if any(x in path for x in ('*','${',':dynamic','<dynamic>','undefined')) or not path.startswith('/api/v1/') or method not in ('GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS') or not re.search(r'\.(?:get|post|put|patch|delete)\b|method\s*:', c.get('expression','')) else missing
    target.append({k:c.get(k) for k in ('binding','location','source_path','expression','operation','route','verdict')})
# Zero generated-operation-name references: requested detector, NOT proof no raw wrapper calls.
portal_text={p:clean(text(p)) for p in PORTAL}
portal_all='\n'.join(portal_text.values())
zero_refs=[]
for operation in operations:
    if not operation['operation']: continue
    binding=operation['method']+' '+operation['path']
    route=route_by_binding.get((operation['method'],canon(operation['path'])))
    if route is None: continue
    release=next((x for x in release_entries if x['binding'].split(' ',1)[0]==operation['method'] and canon(x['binding'].split(' ',1)[1])==canon(operation['path'])),None)
    if not release or release['requirement'] not in sections['A']: continue
    if re.search(r'\b'+re.escape(operation['operation'])+r'\b',portal_all): continue
    inventory_refs=sorted({c['location'] for c in call_records if c.get('binding') and c['binding'].split(' ',1)[0]==operation['method'] and canon(c['binding'].split(' ',1)[1])==canon(operation['path']) and c.get('location')})
    fixed_segments=[s for s in operation['path'].removeprefix('/api/v1/').split('/') if not re.search(r'\{|:',s)]
    suffix='/'.join(fixed_segments[-2:])
    raw_hints=[p for p,s in portal_text.items() if suffix and suffix in s]
    zero_refs.append(dict(**operation,binding=binding,controller=route['source'],release=release,inventory_refs=inventory_refs,raw_path_hints=raw_hints,classification='wrapper-call-present' if inventory_refs else 'no-name-reference-needs-screen-trace'))
# Raw literal HTTP calls beyond enabled graph, separate from the canonical graph's findings.
raw_missing=[]
for path,source in portal_text.items():
    for match in re.finditer(r'\b(?:backendApi|apiClient|api)\.(get|post|put|patch|delete)\s*(?:<[^;\n]*?>)?\s*\(\s*([\'\"])(/[^\'\"\n]*)\2',source):
        method=match[1].upper(); target=match[3]
        full=target if target.startswith('/api/v1/') else '/api/v1'+target
        if (method,canon(full)) not in route_by_binding:
            raw_missing.append(dict(binding=method+' '+full,location=loc(path,match.start()),expression=match[0],classification='literal-call-no-route-candidate'))
# Output exhaustive inventories first, with no arbitrary truncation.
inputs={p:hashlib.sha256(text(p).encode()).hexdigest() for p in sorted(set(BACKEND+EDGE+MIGRATIONS+PORTAL+['backend/prisma/schema.prisma','backend/openapi.json','backend/operation-catalogue.json','docs/security/inventories/portal-release-calls.json','docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md']))}
dump('inputs.json',dict(head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),files=inputs))
dump('tables.json',dict(status='static-census-not-row-existence-proof',models=models,read_no_detected_writer=[r['model'] for r in read_only],counts=dict(models=len(models),read_no_detected_writer=len(read_only),backend_files=len(BACKEND),edge_files=len(EDGE),migration_files=len(MIGRATIONS))))
dump('grants.json',dict(status='partial-runtime-tracing',capabilities=sorted(caps.values(),key=lambda e:e['capability']),no_grant_path=no_grant,deny_provider_bindings=[dict(location=loc(p,m.start()),provider=m[1]) for p in BACKEND if p.endswith('.module.ts') for m in re.finditer(r'use(?:Class|Existing):\s*((?:DenyAll|No)[A-Za-z_0-9]*(?:Grant|Grants)[A-Za-z_0-9]*)',SOURCE[p])],counts=dict(vocabulary_and_assertion_literals=len(caps),no_grant_path=len(no_grant),list_A=sum('A' in e['profile'] for e in no_grant),outside_list_A=sum('A' not in e['profile'] for e in no_grant),unresolved=sum(e['status'] in ('unresolved','empty-map-candidate') for e in caps.values()))))
dump('calls.json',dict(status='static-candidates-not-runtime-404-proof',census_records=len(call_records),missing_from_route_census=missing,unresolved_calls=unresolved_calls,raw_literal_missing_candidates=raw_missing,enabled_zero_operation_name_refs=zero_refs,counts=dict(missing_from_route_census=len(missing),raw_literal_missing_candidates=len(raw_missing),unresolved_calls=len(unresolved_calls),enabled_zero_operation_name_refs=len(zero_refs),zero_name_with_wrapper_calls=sum(bool(e['inventory_refs']) for e in zero_refs))))
md('tables.md','# Table lifecycle inventory\n\nAll models are enumerated in tables.json, including exact schema/model/table spelling, non-test non-seed backend reads/writes, edge writes, and migration DML. Migration function/trigger/backfill DML counts as a potential writer, not as an enabled school-facing creator. No live database was read. "No detected writer" is a source-search result, not proof a school table is empty. Relation-only reads, aliases and composed SQL remain limitations. No entries omitted.\n\n## Read with no detected writer\n\n'+'\n'.join(f"- {r['model']} ({r['schema']}.{r['table']}), {r['schema_location']}; reads: "+', '.join(x['location'] for x in r['reads'])+'; downstream bindings: '+', '.join(o['binding'] for o in r['operation_hints'])+'; portal hints: '+', '.join(r['portal_hints'])+'. '+r['empty_state'] for r in read_only)+'\n\n## Complete per-model index\n\n'+'\n'.join(f"- {r['model']}: {r['classification']}; backend readers: {', '.join(r['backend_read_files']) or 'none detected'}; backend writers: {', '.join(r['backend_write_files']) or 'none detected'}; edge DML: {len(r['edge_writes'])}; migration DML: {len(r['migration_writes'])}." for r in models))
md('grants.md','# Grant-source inventory\n\nStatus: PARTIAL. grants.json enumerates vocabulary/assertion literals and their source locations. A vocabulary is not an asserted gate; an empty legacy map is not proof of denial when a role adapter exists. Only closed lifecycle/cohort resolver map misses are initially confirmed; all other empty-map and unresolved cases need authority-port tracing. No permission is proposed or enabled by this audit. No entries omitted from the extracted inventory.\n\n## List A confirmed misses\n\n'+'\n'.join('- '+e['capability'] for e in no_grant if 'A' in e['profile'])+'\n\n## Outside list A: confirmed closed-map misses\n\n'+'\n'.join(f"- {e['capability']} — {','.join(e['profile'])}; requirements: {','.join(e['requirements']) or 'no exact row assigned'}; assertions: "+', '.join(x['location'] for x in e['assertions'])+'; evidence: '+', '.join(x['location'] for x in e['grant_evidence']) for e in no_grant if 'A' not in e['profile'])+'\n\n## Remaining extracted capability/permission index\n\n'+'\n'.join(f"- {e['capability']}: {e['status']}; definitions {', '.join(e['definitions'])}; literal assertions {', '.join(a['location'] for a in e['assertions']) or 'none extracted (symbol use may exist)'}." for e in sorted(caps.values(),key=lambda e:e['capability'])))
md('calls.md','# Call / handler inventory\n\n"Enabled" below means proposed list A membership, not runtime activation. Uncatalogued does not mean missing handler. Operation-name absence does not mean absent screen: wrappers and raw paths can call the same route. calls.json retains complete records and separates these cases; nothing is truncated. Static inventories are compared, not regenerated or imported as executable application code.\n\n## Existing portal graph calls missing from route census\n\n'+'\n'.join(f"- {e['binding']} — {e['location']}; {e.get('expression')}" for e in missing)+'\n\n## Wider portal literal-call candidates (outside graph included)\n\n'+'\n'.join(f"- {e['binding']} — {e['location']}" for e in raw_missing)+'\n\n## List A backend handlers with zero generated operation-name references\n\n'+'\n'.join(f"- {e['operation']} — {e['binding']}; {e['controller']}; {e['release']['location']}; {e['release']['requirement']}; {e['classification']}; graph wrapper calls: {', '.join(e['inventory_refs']) or 'none'}; raw path hints: {', '.join(e['raw_path_hints']) or 'none'}." for e in zero_refs))
summary=dict(models=len(models),tables_read_no_detected_writer=len(read_only),capabilities=len(caps),confirmed_closed_map_misses=len(no_grant),list_A=sum('A' in e['profile'] for e in no_grant),outside_list_A=sum('A' not in e['profile'] for e in no_grant),calls_missing_route_census=len(missing),raw_literal_missing_candidates=len(raw_missing),enabled_zero_name_refs=len(zero_refs),zero_name_with_wrapper_calls=sum(bool(e['inventory_refs']) for e in zero_refs),unresolved_calls=len(unresolved_calls))
dump('summary.json',summary)
print('AUDIT_CENSUS '+json.dumps(summary,sort_keys=True))
print('AUDIT_INPUTS '+str(len(inputs))+' tracked source files fingerprinted; no application execution or network calls')
