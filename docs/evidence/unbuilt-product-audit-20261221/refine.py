#!/usr/bin/env python3
"""Refine static findings using current route declarations and reviewed source checks."""
# Running this module runs the initial census first; no application code is imported.
import runpy
from pathlib import Path
import json
import re

A = runpy.run_path(str(Path(__file__).with_name('audit.py')))
ROOT, OUT = A['ROOT'], A['OUT']
text, clean, loc, canon, dump, md = (A[k] for k in ('text','clean','loc','canon','dump','md'))
BACKEND, SOURCE, PORTAL = (A[k] for k in ('BACKEND','SOURCE','PORTAL'))
models, caps, no_grant = (A[k] for k in ('models','caps','no_grant'))
source_routes=[]
unparsed_controllers=[]
for path in BACKEND:
    source=SOURCE[path]
    if '@Controller(' not in source: continue
    base=re.search(r'@Controller\(\s*([\'\"])([^\'\"]*)\1\s*,?\s*\)',source)
    if not base:
        unparsed_controllers.append(path)
        continue
    for m in re.finditer(r'@(Get|Post|Put|Patch|Delete|Head|Options|All)\(\s*(?:([\'\"])([^\'\"]*)\2)?\s*\)',source):
        full='/api/v1/'+('/'.join([base[2].strip('/'),(m[3] or '').strip('/')])).strip('/')
        source_routes.append(dict(method=m[1].upper(),path=full,location=loc(path,m.start())))
route_keys={(r['method'],canon(r['path'])) for r in source_routes}
stored_keys=set(A['route_by_binding'])
def matching_routes(method,path):
    target=canon(path).split('/')
    matches=[]
    for candidate_method,candidate_path in route_keys|stored_keys:
        if candidate_method not in (method,'ALL'): continue
        segments=candidate_path.split('/')
        if len(segments)!=len(target): continue
        if all(a==b or a==':param' or b==':param' for a,b in zip(segments,target)):
            matches.append(candidate_method+' '+candidate_path)
    return sorted(matches)
# Parse direct portal transports anew, including template literals and multiline generic types.
fresh_calls=[]
for path in PORTAL:
    source=clean(text(path))
    for m in re.finditer(r'\b(?:backendApi|apiClient|api)\.(get|post|put|patch|delete)\b',source):
        pos=m.end()
        while pos<len(source) and source[pos].isspace(): pos+=1
        if pos<len(source) and source[pos]=='<':
            depth=0
            while pos<len(source):
                if source[pos]=='<': depth+=1
                if source[pos]=='>':
                    depth-=1
                    if depth==0:
                        pos+=1
                        break
                pos+=1
        while pos<len(source) and source[pos].isspace(): pos+=1
        if pos>=len(source) or source[pos]!='(': continue
        pos+=1
        while pos<len(source) and source[pos].isspace(): pos+=1
        if pos>=len(source) or source[pos] not in "'\"`": continue
        quote=source[pos]; end=pos+1
        while end<len(source):
            if source[end]==quote and source[end-1]!='\\': break
            end+=1
        target=source[pos+1:end]
        if not target.startswith('/'): continue
        full=target if target.startswith('/api/v1/') else '/api/v1'+target
        fresh_calls.append(dict(binding=m[1].upper()+' '+full,method=m[1].upper(),path=full,location=loc(path,m.start()),expression=source[m.start():end+1]))
# Current declaration OR stored route prevents a missing-handler claim.
# Dynamic placeholders only occupy complete segments; arbitrary prefix/suffix construction is unresolved.
def dynamic_safe(path):
    expressions=re.findall(r'\$\{([^}]*)\}',path)
    if path.count('${')!=len(expressions) or any('?' in e or ':' in e for e in expressions):
        return False
    replaced=re.sub(r'\$\{[^}]*\}',':param',path)
    return ':param' not in replaced or all(':param' not in s or s==':param' for s in replaced.split('/'))
missing=[]
for call in fresh_calls:
    key=(call['method'],canon(call['path']))
    if key in route_keys or key in stored_keys or matching_routes(call['method'],call['path']): continue
    if not dynamic_safe(call['path']): continue
    missing.append(call)
# Deduplicate by method + canonical route; all call sites remain attached.
missing_bindings={}
for call in missing:
    key=call['method']+' '+canon(call['path'])
    row=missing_bindings.setdefault(key,dict(binding=key,call_sites=[],status='no-static-handler-match',not_runtime_proof=True))
    row['call_sites'].append(call)
zero=A['zero_refs']
for row in zero:
    key=(row['method'],canon(row['path']))
    row['current_direct_call_sites']=[c['location'] for c in fresh_calls if (c['method'],canon(c['path']))==key]
    row['inventory_is_historical_hint']=True
    row['classification']='current-direct-call-present' if row['current_direct_call_sites'] else 'no-name-reference-needs-wrapper-trace'
# Manual source reviews, kept separate from automatically extracted hints.
table_reviews={
'comm_dispatch_audiences':('backend/src/communication/outbox/comm-dispatch-capability.guard.ts:47','Communication dispatch','If empty, every new dispatch audience lookup is refused before any dispatch effect; no audience reservation/creation API was found.'),
'comm_dispatch_audience_members':('backend/src/communication/outbox/comm-dispatch-audience.helper.ts:56','Communication audience materialisation','If empty, the selected audience resolves no member links and hence no recipients; no school member-materialisation writer was found.'),
'comm_quiet_hours_policies':('backend/src/communication/cross-cutting/comm-quiet-hours.helper.ts:133','SMS/outbox provider dispatch','If empty, evaluateQuietHours(null) suppresses with QUIET_HOURS_POLICY_NOT_SIGNED (:96-97), rather than choosing a default window.'),
'research_capability_grants':('backend/src/university/university-research-capability.service.ts:32','University research ethics/supervisor/result/examiner and purpose-grant issuance','If empty, holdsCapability is false and requireCapability throws RESEARCH_AUTHORITY_MISSING (:66-69). The existing research_data_grants writer grants a different purpose and does not populate this authority store.'),
'research_family_activations':('backend/src/university/university-research-authority.helper.ts:137','University research authority status','If empty, loadActivatedFamilies returns []; authorityStatusView evaluates each action without an activated family; these are pending-authority actions, not enabled first-school operations.'),
'examiner_rules':('backend/src/university/university-research-examiner.service.ts:98','University research examiner appointment','If empty, appointment passes a null rule into toExaminerRule/evaluateExaminerAppointment; cannot use a school-approved examiner policy. Exact refusal requires evaluator trace.'),
'decision_vocabularies':('backend/src/university/university-research-decision.service.ts:109','University research defence and decision issuance','If empty, the school/programme vocabulary prerequisite is missing; issue refuses rather than issuing an unbound label (service contract :37-44).'),
'staff_research_qualifications':('backend/src/university/research-supervisor-facts.helper.ts:44','University research supervisor assignment','If empty, the candidate has no evidenced qualifications in supervisionVerdict; eligibility evaluation receives an empty qualification list, not a seeded default.'),
'supervisor_conflict_declarations':('backend/src/university/research-supervisor-facts.helper.ts:48','University research supervisor and examiner appointment','If empty, no declared conflicts are supplied to the evaluator; this alone does not guarantee refusal. A missing declaration ceremony is not evidence of a safe policy.'),
'research_panel_members':('backend/src/university/university-research-review.helper.ts:102','University research proposal review/panel authority','If empty, findLivePanelRow returns null, so no panel membership can establish review authority. Existing project, data-purpose and capability grants are different records.'),
}
for row in models:
    row['review_status']='not-individually-reviewed'
    if row['model'] in table_reviews:
        location,operation,impact=table_reviews[row['model']]
        row['review_status']='source-reviewed-static-no-writer'
        row['review']=dict(location=location,dependent_operation=operation,conditional_empty_effect=impact)
    if row['model']=='audit_log_entries' and row['schema']=='auth':
        row['external_writer_caveat']='Supabase Auth provider owns this auth-schema store; no application writer is expected. Do not queue an application creator merely because the local census finds none.'
# Research capabilities resolve against the unwritten capability table, not the data-purpose grant API.
for cap in A['literals'](SOURCE['backend/src/common/capabilities/research-supervision.capabilities.ts']):
    if not cap.startswith('research.'): continue
    entry=caps[cap]
    entry['status']='no-grant-path-unwritten-authority-store'
    entry['grant_evidence'].append(dict(kind='read-only-authority-store',location='backend/src/university/university-research-capability.service.ts:32',store='research_capability_grants',different_store_writer='backend/src/university/university-research-grants.service.ts:106'))
    entry['profile']=['outside-profile']
    if entry not in no_grant: no_grant.append(entry)
# Two directly verified no-portal-call operations. A name-only miss is insufficient for the others.
confirmed_screenless=[]
for operation in ('EnrolmentCreateController_create','EnrolmentPrerequisiteController_authorize'):
    row=next(r for r in zero if r['operation']==operation)
    assert not row['current_direct_call_sites']
    row['reviewed_screen_status']='no-portal-binding-found-after-name-and-route-search'
    confirmed_screenless.append(row)
# Ten samples per requested list. For handlers, preserve falsifications of the proposed detector.
samples=[]
for name,(location,operation,impact) in table_reviews.items():
    row=next(r for r in models if r['model']==name)
    assert row['reads'] and not row['writes'] and not row['migration_writes']
    samples.append(dict(list='tables',id=name,held=True,location=location,review=impact))
grant_samples=['saas.catalog.manage','saas.catalog.approve','saas.trial.start','school.rename','saas.suspend','tenant.cancel','tenant.lifecycle.read','school.move','staff.school.transfer','school.create']
for cap in grant_samples:
    entry=caps[cap]
    refs=[r for r in entry['references'] if '.controller.ts:' in r]
    assert refs and entry['status']=='no-grant-path-closed-map'
    samples.append(dict(list='grants',id=cap,held=True,location=refs[0],review='Controller assertion -> TenancyLifecycleAuthority -> live module binding -> RoleGrantTenancyLifecycleGrants; closed map lacks this capability and returns false.'))
# Select exactly the ten explicit calls of the prior first-school graph detector.
for row in A['missing']:
    binding=row['binding']; method,path=binding.split(' ',1)
    held=not matching_routes(method,path)
    samples.append(dict(list='calls_without_handler',id=binding,held=held,location=row['location'],review='Opened current portal call; compared current static controller declarations plus compiled route and OpenAPI inventories. Static only: no HTTP request.'))
# First ten name misses: nine have actual wrapper/direct call evidence; one does not.
wrapper_reviews={
'TenantSubscriptionTermsController_activationChoices':('apps/portal/src/pages/tenancy-lifecycle/platform/platform-lifecycle-shared.ts:247','activation-offers'),
'TenantSubscriptionTermsController_activate':('apps/portal/src/pages/tenancy-lifecycle/platform/SubscriptionActivationDialog.tsx:98','/subscriptions'),
'RoleGrantsController_issue':('apps/portal/src/pages/admin/role-grants/grants-api.ts:34','/access/role-grants'),
'RoleGrantsController_revoke':('apps/portal/src/pages/admin/role-grants/grants-api.ts:35','revocations'),
'RecoveryCeremonyController_completeSetup':('apps/portal/src/lib/web-session/invitation-setup-client.ts:42','/setup/complete'),
'AcademicStructureController_define':('apps/portal/src/pages/academic/AssessmentDefinitionForm.tsx:69','/academic/assessments'),
'AcademicStructureController_change':('apps/portal/src/pages/academic/AssessmentDefinitionChangeDialog.tsx:80','/academic/assessments/'),
'EnrolmentPolicyController_draft':('apps/portal/src/pages/academic/EnrolmentPolicyPanel.tsx:74','/enrolment-prerequisite-policies'),
'EnrolmentPolicyController_publish':('apps/portal/src/pages/academic/EnrolmentPolicyPanel.tsx:99','/publish'),
}
for row in zero[:10]:
    op=row['operation']
    if op in wrapper_reviews:
        location,needle=wrapper_reviews[op]
        assert needle in text(location.rsplit(':',1)[0])
        samples.append(dict(list='handlers_without_screen',id=op,held=False,location=location,review='Falsified: generated name absent, but a direct/path-based wrapper calls this binding. A source call does not itself prove UI reachability.'))
    else:
        assert op=='EnrolmentCreateController_create'
        samples.append(dict(list='handlers_without_screen',id=op,held=True,location=row['controller']+':34',review='No portal operation name or route substring found; controller implements POST enrolment-memberships.'))
# Results are documentary source checks, not test-suite receipts.
sample_counts={name:dict(held=sum(r['held'] for r in samples if r['list']==name),of=sum(r['list']==name for r in samples)) for name in ('tables','grants','calls_without_handler','handlers_without_screen')}
dump('sample-checks.json',dict(method='Source reads plus repeatable static checks; held refers to the semantic claim, not just a regex hit.',checks=samples,counts=sample_counts))
# Correct the complete inventories with refined classifications.
read_only=[r for r in models if r['classification']=='read-no-detected-writer']
tables=json.loads((OUT/'tables.json').read_text()); tables['models']=models
tables['reviewed_read_no_writer']=[r['model'] for r in models if r['review_status']=='source-reviewed-static-no-writer']
dump('tables.json',tables)
grants=json.loads((OUT/'grants.json').read_text()); grants['capabilities']=sorted(caps.values(),key=lambda e:e['capability']); grants['no_grant_path']=no_grant
grants['counts'].update(no_grant_path=len(no_grant),list_A=sum('A' in e['profile'] for e in no_grant),outside_list_A=sum('A' not in e['profile'] for e in no_grant),unresolved=sum(e['status'] in ('unresolved','empty-map-candidate') for e in caps.values())); dump('grants.json',grants)
calls=json.loads((OUT/'calls.json').read_text()); calls.update(current_static_source_routes=source_routes,unparsed_controllers=unparsed_controllers,current_portal_direct_calls=fresh_calls,missing_handler_bindings=list(missing_bindings.values()),enabled_zero_operation_name_refs=zero,reviewed_handlers_without_portal_call=confirmed_screenless)
calls['counts'].update(missing_handler_bindings=len(missing_bindings),reviewed_handlers_without_portal_call=len(confirmed_screenless),current_static_routes=len(source_routes),unparsed_controllers=len(unparsed_controllers),zero_name_with_current_direct_calls=sum(bool(r['current_direct_call_sites']) for r in zero)); dump('calls.json',calls)
md('review.md','# Source review and corrected interpretations\n\nThese are static source findings, not database state or runtime/release evidence.\n\n## Tables: ten reviewed rows\n\n'+'\n'.join(f'- {name}: {location}. {operation}. {impact}' for name,(location,operation,impact) in table_reviews.items())+'\n\n## Corrections to tempting conclusions\n\n- auth.audit_log_entries is provider-owned; absence of an application writer is not an unbuilt school feature.\n- student_enrollments has non-test creators (students-create-helpers.service.ts:185; students-enroll-ops.service.ts:182; enrollment-promotion-writer.ts:100). It is therefore NOT in the literal no-writer list. Whether those writers are enabled is a distinct release-admission question; the earlier supervising finding was explicitly about enabled writers, not all writers. This audit does not close that mismatch.\n- research_data_grants has a governed purpose-grant writer; it is not research_capability_grants. Research grant.issue depends on an authority row no scanned creator produces, so the data-grant endpoint cannot bootstrap its own authority.\n- backend/prisma/applied-ddl.sql is schema material, not an executable backend reader. It was excluded after the first extraction showed a hostel_rooms false candidate.\n- Historic portal-release-calls locations can drift. For example its activation-offers hit in platform-tenant-lifecycle.ts:150 now reads a provisioning intent. Current direct transport extraction is retained separately; historic import chains are hints, never proof of current callers.\n- The requested generated-name detector yields '+str(len(zero))+' list A handler candidates. Of its first ten, nine have actual path/wrapper calls and only one retains the no-portal-call claim. Do not build duplicate screens from name absence alone.\n- Academic publication policy drafts/sign exist at academic-publication-policy.controller.ts:67/:83, with a school capability at :49, but no academic-publication/policy substring or generated policy operation name was found in portal source. These source operations are not among the literal list A release bindings; they need a catalogue/admission decision as well as UI wiring, not a new backend implementation assumed missing by name.\n\n## Complete fresh missing-handler binding index\n\n'+'\n'.join(f"- {r['binding']}: "+', '.join(c['location'] for c in r['call_sites']) for r in missing_bindings.values())+'\n\n## Sample outcomes\n\n'+json.dumps(sample_counts,indent=2)+'\n\n## Limits on completeness\n\nAll schema models and all extracted literals/call sites are retained without a size cutoff. Individual writer/authority/UX tracing is complete only for the reviewed subset. Unresolved entries are not asserted absent or safe; these prevent a DONE verdict. Static source routes omit composite/computed decorators and cannot prove registration or an enabled success path. No source claim here is a substitute for an owner decision or end-to-end school journey.\n')
summary=json.loads((OUT/'summary.json').read_text());summary.update(confirmed_grant_path_misses=len(no_grant),outside_list_A=sum('A' not in e['profile'] for e in no_grant),reviewed_read_no_writer=len(table_reviews),fresh_missing_handler_bindings=len(missing_bindings),reviewed_handlers_without_portal_call=len(confirmed_screenless),sample_check=sample_counts)
dump('summary.json',summary)
print('AUDIT_REFINED '+json.dumps(summary,sort_keys=True))
print('AUDIT_SAMPLES '+json.dumps(sample_counts,sort_keys=True))
print('AUDIT_STATIC_ROUTES '+str(len(source_routes))+' declarations; '+str(len(unparsed_controllers))+' computed/unparsed controller bases')
