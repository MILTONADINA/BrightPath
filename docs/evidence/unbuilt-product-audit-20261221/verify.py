#!/usr/bin/env python3
"""Validate evidence structure, source bindings, counts and lane. Not a product test suite."""
from pathlib import Path
import hashlib
import json
import re
import subprocess

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[2]
PREFIX='docs/evidence/unbuilt-product-audit-20261221/'
def load(name): return json.loads((OUT/name).read_text())
inputs=load('inputs.json')
for path,digest in inputs['files'].items():
    actual=hashlib.sha256((ROOT/path).read_text(errors='replace').encode()).hexdigest()
    if actual!=digest: raise SystemExit('SOURCE_CHANGED '+path)
print('AUDIT_VERIFY_INPUTS PASS '+str(len(inputs['files']))+' source fingerprints match')
tables,grants,calls,jobs,summary,samples=(load(n) for n in ('tables.json','grants.json','calls.json','jobs.json','summary.json','sample-checks.json'))
schema=(ROOT/'backend/prisma/schema.prisma').read_text()
assert {r['model'] for r in tables['models']}==set(re.findall(r'^model\s+(\w+)\s*\{',schema,re.M))
assert len(tables['models'])==len({r['model'] for r in tables['models']})
readonly=[r for r in tables['models'] if r['classification']=='read-no-detected-writer']
assert len(readonly)==summary['tables_read_no_detected_writer']
assert all(r['reads'] and not r['writes'] and not r['migration_writes'] for r in readonly)
assert len(grants['no_grant_path'])==summary['confirmed_grant_path_misses']==grants['counts']['no_grant_path']
assert sum('A' in e['profile'] for e in grants['no_grant_path'])==summary['list_A']
assert sum('A' not in e['profile'] for e in grants['no_grant_path'])==summary['outside_list_A']
assert len(jobs['jobs'])==summary['jobs']==jobs['counts']['total']
assert all(len(j['requirement_rows'])<=7 and len(j['acceptance'])<=7 for j in jobs['jobs'])
assert [j['id'] for j in jobs['jobs']]==[f'J{i:03}' for i in range(1,len(jobs['jobs'])+1)]
assert len(calls['missing_handler_bindings'])==summary['fresh_missing_handler_bindings']
for name,count in samples['counts'].items():
    records=[r for r in samples['checks'] if r['list']==name]
    assert len(records)==count['of']==10
    assert sum(r['held'] for r in records)==count['held']
# Earliest class refusal: no writer/schema search result or zero-name hit alone can become an unqualified build fact.
assert summary['verdict']=='PARTIAL'
assert sum(not r['held'] for r in samples['checks'] if r['list']=='handlers_without_screen')==9
assert any(r.get('external_writer_caveat') for r in tables['models'])
assert not any(r['model']=='hostel_rooms' for r in readonly)
# Negative control: a name-only candidate cannot justify a confirmed no-screen status.
def admissible_screen_claim(record):
    return bool(record.get('reviewed_screen_status')) and not record.get('current_direct_call_sites')
assert not admissible_screen_claim(dict(classification='no-name-reference-needs-wrapper-trace'))
assert all(admissible_screen_claim(r) for r in calls['reviewed_handlers_without_portal_call'])
for filename in ('tables.md','tables.json','grants.md','grants.json','calls.md','jobs.md','jobs.json','method.md'):
    assert (OUT/filename).is_file(),filename
# Only a source location, never copied provider values or source file bodies, is retained by review checks.
for record in samples['checks']:
    path,number=record['location'].rsplit(':',1)
    assert (ROOT/path).is_file(),path
    assert 0<int(number)<=len((ROOT/path).read_text().splitlines())
status=subprocess.check_output(['git','status','--porcelain','--untracked-files=all'],cwd=ROOT,text=True).splitlines()
for entry in status:
    path=entry[3:]
    assert path.startswith(PREFIX),'OUT_OF_LANE '+path
changed=subprocess.check_output(['git','diff','--name-only',inputs['head']],cwd=ROOT,text=True).splitlines()
assert all(path.startswith(PREFIX) for path in changed),changed
print('AUDIT_VERIFY_COUNTS PASS models, findings, samples and bounded job counts reconcile')
print('AUDIT_VERIFY_CLASSIFICATION PASS provider-owned/schema-only/name-only false positives refused')
print('AUDIT_VERIFY_LANE PASS all changed and untracked paths are inside '+PREFIX)
limits=[
    'PARTIAL: only ten no-writer tables received individual source/conditional-UX review; other candidates require alias/wrapper/creator tracing.',
    'Grant vocabulary/assertion extraction is lexical; symbol/composite/dynamic permission paths and most empty-map/deny-provider runtime chains are unresolved.',
    'No database was queried: existing/provider/imported data and real school empty states are unknown; migration DML is a potential writer, not proof of execution or enabled creation.',
    'Raw SQL composed from strings, dynamic table delegates, nested relation writes/reads and calls through wrappers may escape recognition.',
    'Stored OpenAPI, generated operations and portal-call census can drift; current static controllers reduce false positives but computed/composite routes remain unresolved.',
    'Zero generated-operation-name references do not prove no screen: nine of ten sampled claims were falsified by path/wrapper calls.',
    'The queue is local evidence only; candidate jobs require source verification, narrow builder lanes and named owner decisions before implementation. No external scheduler was changed.',
    'No tests, Docker, server, migration, hosted service, GitHub write or production activation was run.'
]
report=dict(verdict='PARTIAL',tables_read_never_written=dict(count=len(readonly),meaning='static no-detected-writer candidates',source_reviewed=summary['reviewed_read_no_writer'],not_individually_reviewed=len(readonly)-summary['reviewed_read_no_writer']),capabilities_without_grant_path=dict(count=len(grants['no_grant_path']),list_A=summary['list_A'],outside_list_A=summary['outside_list_A'],coverage='confirmed reviewed resolver/store subset; not a complete authority census'),calls_without_handler=dict(count=summary['calls_without_handler_reviewed'],meaning='source-reviewed subset',fresh_static_candidates=len(calls['missing_handler_bindings'])),handlers_without_screen=dict(count=summary['handlers_without_screen_reviewed'],meaning='source-reviewed no-portal-call subset; UI reachability not runtime-tested',zero_generated_name_candidates=len(calls['enabled_zero_operation_name_refs'])),jobs=dict(count=len(jobs['jobs']),first_ten_titles=summary['first_ten_job_titles'],external_queue_changed=False),sample_check=samples['counts'],source_head=inputs['head'],commits=[],limits_of_the_method=limits)
(OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n')
compact=dict(verdict=report['verdict'],models=len(tables['models']),tables_candidates=len(readonly),tables_reviewed=summary['reviewed_read_no_writer'],capabilities_without_grant_path=report['capabilities_without_grant_path']['count'],list_A=summary['list_A'],outside_list_A=summary['outside_list_A'],calls_without_handler_reviewed=summary['calls_without_handler_reviewed'],fresh_missing_handler_candidates=len(calls['missing_handler_bindings']),handlers_without_portal_call_reviewed=summary['handlers_without_screen_reviewed'],zero_generated_name_candidates=len(calls['enabled_zero_operation_name_refs']),jobs=len(jobs['jobs']))
print('AUDIT_REPORT '+json.dumps(compact,sort_keys=True))
print('AUDIT_SAMPLE_REPORT '+json.dumps(samples['counts'],sort_keys=True))
print('AUDIT_ARTIFACT '+str(OUT/'report.json'))
