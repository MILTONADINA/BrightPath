#!/usr/bin/env python3
"""Generate backend/test/support/library-mutations.json from the library helpers.

BPA-LIBRARY (feature 23) mutation catalogue. Every mutant is an exact single-site
textual edit (find -> replace) of a production helper. The generator derives, from
the current source:

  * a `school:` mutant for every school-scope predicate (libraryRecordScopeWhere),
  * a `tenant:` mutant for the tenant predicate beside it,
  * an `audit:` mutant for every appendLibraryAudit write,
  * a few named single-site defences (compare-and-set predicates, the ownership
    check, the return guard, in-transaction re-reads).

and asserts each `find` occurs exactly once, so the committed catalogue is
self-contained. `scripts/library-mutation-proof.mjs` applies it to the anchor
suites; `backend/src/library/library-mutation-receipts.spec.ts` checks the
catalogue still applies and still covers every predicate and audit write.

INV-VERIFY-001 (a gate MUST be proven able to fail) and INV-VERIFY-013 (a fix MUST
address the class): the catalogue is derived from every predicate and audit write.
CI coverage of the catalogue is backend/src/library/library-mutation-receipts.spec.ts,
which runs in the backend jest suite.

usage:
  python3 scripts/library-mutation-catalogue.py            rewrite the catalogue
  python3 scripts/library-mutation-catalogue.py --check    fail when it is stale
"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LIB = 'backend/src/library/'
HELPERS = [
    LIB + 'library-custody.helper.ts',
    LIB + 'library-views.helper.ts',
    LIB + 'library-title.helper.ts',
    LIB + 'library-copy.helper.ts',
    LIB + 'library-licence.helper.ts',
    LIB + 'library-loss.helper.ts',
    LIB + 'library-return.helper.ts',
    LIB + 'library-loan-view.helper.ts',
    LIB + 'library-loan-commit.helper.ts',
    LIB + 'library-reservation-core.helper.ts',
    LIB + 'library-reservation-expiry.helper.ts',
    LIB + 'library-reservation-reserve.helper.ts',
    LIB + 'library-reservation-cancel.helper.ts',
    LIB + 'library-fine-assess.helper.ts',
    LIB + 'library-fine-appeal-file.helper.ts',
    LIB + 'library-fine-appeal-decide.helper.ts',
    LIB + 'library-circulation.service.ts',
]
mutants = []
seen = set()
REASON = ("An in-transaction re-read of a row the SAME operation already found by primary key under this "
          "tenant and school one statement earlier. It names the same row, and tenant_id is immutable, so "
          "dropping the predicate cannot change any outcome; it stays as defence in depth. The outer "
          "lookup, the borrower check and the compare-and-set carry the isolation and are each killed "
          "(see the tenant: and cas: entries).")


def read(file):
    return (ROOT / file).read_text()


def add(mid, kind, file, find, replace, description, expect='KILLED', reason=None):
    assert mid not in seen, mid
    seen.add(mid)
    text = read(file)
    n = text.count(find)
    assert n == 1, f'{mid}: `find` occurs {n} times in {file}'
    entry = dict(id=mid, kind=kind, file=file, find=find, replace=replace,
                 description=description, expect=expect)
    if reason:
        entry['reason'] = reason
    mutants.append(entry)


def enclosing_function(text, pos):
    best = None
    for m in re.finditer(r'^(?:export )?(?:async )?function (\w+)', text[:pos], re.M):
        best = m.group(1)
    if best:
        return best
    for m in re.finditer(r'^  (?:async )?(\w+)\(', text[:pos], re.M):
        if m.group(1) not in ('constructor', 'if', 'for', 'return', 'while'):
            best = m.group(1)
    return best or 'module'


# ---------------------------------------------------------------------------
# 1. Every school-scope spread, and the tenant predicate beside it.
# ---------------------------------------------------------------------------
SPREAD = re.compile(
    r'[ \t]*\.\.\.libraryRecordScopeWhere<Prisma\.(\w+)WhereInput>\(\s*scope,?\s*\),?\n')
for file in HELPERS:
    text = read(file)
    for m in SPREAD.finditer(text):
        model = m.group(1)
        fn = enclosing_function(text, m.start())
        tag = f'{fn}:{model}'
        # context: the lines before the spread, back to the opening of the call
        start = m.start()
        lines_before = 0
        ctx_start = start
        while lines_before < 12:
            ctx_start = text.rfind('\n', 0, ctx_start - 1) + 1
            lines_before += 1
            ctx = text[ctx_start:m.end()]
            if text.count(ctx) == 1 and lines_before >= 3:
                break
        ctx = text[ctx_start:m.end()]
        without_spread = text[ctx_start:m.start()] + text[m.end():m.end()]
        add(f'school:{tag}', 'school-scope', file, ctx, without_spread,
            f'{fn}: the school scope is removed from the {model} lookup')
        tenant_line = re.search(r'[ \t]*tenant_id: actor\.tenantId,\n', text[ctx_start:m.start()])
        if tenant_line:
            only_tenant_removed = (
                text[ctx_start:ctx_start + tenant_line.start()]
                + text[ctx_start + tenant_line.end():m.end()])
            add(f'tenant:{tag}', 'tenant-predicate', file, ctx, only_tenant_removed,
                f'{fn}: the tenant predicate is removed from the {model} lookup')

# ---------------------------------------------------------------------------
# 2. Every audit write (FR-004: one audit fact per effect).
# ---------------------------------------------------------------------------
audit_sites = []
for file in HELPERS:
    text = read(file)
    for m in re.finditer(r'[ \t]*await appendLibraryAudit\(.*?\);\n', text, re.S):
        literals = re.findall(r"'(library\.[\w.]+)'", m.group(0))
        audit_sites.append((file, m.group(0), '|'.join(literals), enclosing_function(text, m.start())))
counts = {}
for _, _, action, _ in audit_sites:
    counts[action] = counts.get(action, 0) + 1
for file, call, action, fn in audit_sites:
    mid = f'audit:{action}' + (f'@{fn}' if counts[action] > 1 else '')
    add(mid, 'audit-write', file, call, '', f'{fn}: the audit write for {action} is removed')

# ---------------------------------------------------------------------------
# 3. Named single-site defences.
# ---------------------------------------------------------------------------
CUSTODY = LIB + 'library-custody.helper.ts'
VIEWS = LIB + 'library-views.helper.ts'
TITLE = LIB + 'library-title.helper.ts'
COPY = LIB + 'library-copy.helper.ts'
R = LIB + 'library-return.helper.ts'
C = LIB + 'library-reservation-cancel.helper.ts'
RESERVE = LIB + 'library-reservation-reserve.helper.ts'
F = LIB + 'library-fine-assess.helper.ts'
FA = LIB + 'library-fine-appeal-file.helper.ts'
LC = LIB + 'library-loan-commit.helper.ts'


def sub(text_find, text_replace):
    return text_find, text_replace


cas_block = ("        id: args.copy.id,\n        tenant_id: ctx.actor.tenantId,\n"
             "        organization_id: ctx.organizationId,\n        version: args.copy.version,\n"
             "        custody_state: { in: [...args.from] },\n")
add('cas:tenant', 'tenant-predicate', CUSTODY, cas_block,
    cas_block.replace("        tenant_id: ctx.actor.tenantId,\n", ''),
    'casCopyTransition: the tenant predicate is removed from the compare-and-set')
add('cas:school', 'school-scope', CUSTODY, cas_block,
    cas_block.replace("        organization_id: ctx.organizationId,\n", ''),
    'casCopyTransition: the school predicate is removed from the compare-and-set')
add('cas:version', 'guard', CUSTODY, cas_block,
    cas_block.replace("        version: args.copy.version,\n", ''),
    'casCopyTransition: the version predicate is removed from the compare-and-set')
add('cas:state', 'guard', CUSTODY, cas_block,
    cas_block.replace("        custody_state: { in: [...args.from] },\n", ''),
    'casCopyTransition: the custody-state predicate is removed from the compare-and-set')

title_read = ("    const row = await client.library_titles.findFirst({\n"
              "      where: { id, tenant_id: tenantId, organization_id: organizationId },\n")
add('tenant:readTitle', 'tenant-predicate', TITLE, title_read,
    title_read.replace('tenant_id: tenantId, ', ''),
    'readTitle: the tenant predicate is removed')
copy_read = ("    const row = await client.library_copies.findFirst({\n"
             "      where: { id, tenant_id: tenantId, organization_id: organizationId },\n")
add('tenant:readCopy', 'tenant-predicate', COPY, copy_read,
    copy_read.replace('tenant_id: tenantId, ', ''),
    'readCopy: the tenant predicate is removed')

retire_inner = ("        const copy = await tx.library_copies.findFirst({\n          where: {\n"
                "            id: copyId,\n            tenant_id: actor.tenantId,\n"
                "            organization_id: organizationId,\n          },\n        });\n"
                "        if (!copy) {\n")
add('tenant:retireLibraryCopy:inner', 'tenant-predicate', COPY, retire_inner,
    retire_inner.replace("            tenant_id: actor.tenantId,\n", ''),
    'retireLibraryCopy: the tenant predicate is removed from the in-transaction copy lookup',
    expect='EQUIVALENT', reason=REASON)

loan_inner = ("    const copy = await tx.library_copies.findFirst({\n      where: {\n"
              "        id: dto.copy_id,\n        tenant_id: actor.tenantId,\n"
              "        organization_id: organizationId,\n")
add('tenant:commitInTransaction:copy', 'tenant-predicate', LC, loan_inner,
    loan_inner.replace("        tenant_id: actor.tenantId,\n", ''),
    'commitInTransaction: the tenant predicate is removed from the in-transaction copy lookup',
    expect='EQUIVALENT', reason=REASON)

return_inner = ("        const loan = await tx.library_loans.findFirst({\n          where: {\n"
                "            id: loanId,\n            tenant_id: actor.tenantId,\n")
add('tenant:recordLibraryReturn:inner', 'tenant-predicate', R, return_inner,
    return_inner.replace("            tenant_id: actor.tenantId,\n", ''),
    'recordLibraryReturn: the tenant predicate is removed from the in-transaction loan lookup',
    expect='EQUIVALENT', reason=REASON)

return_guard = ("                  organization_id: organizationId,\n"
                "                  returned_at: null,\n                },\n"
                "                data: {\n                  returned_at: now,\n")
add('guard:return:open-loan-only', 'guard', R, return_guard,
    return_guard.replace("                  returned_at: null,\n", ''),
    'recordLibraryReturn: the returned_at IS NULL guard is removed from the loan update')

avail_scope = ("      libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),\n"
               "      page.data.map((row) => row.id),\n")
add('school:listLibraryTitles:availability', 'school-scope', TITLE, avail_scope,
    "      {},\n      page.data.map((row) => row.id),\n",
    'listLibraryTitles: the school scope is removed from the availability counts')
avail_tenant = ("      where: {\n        tenant_id: tenantId,\n        ...scopeWhere,\n"
                "        title_id: { in: [...titleIds] },\n      },\n      _count: { _all: true },\n")
add('tenant:readTitleAvailability:counts', 'tenant-predicate', VIEWS, avail_tenant,
    avail_tenant.replace("        tenant_id: tenantId,\n", ''),
    'readTitleAvailability: the tenant predicate is removed from the custody counts')

fine_lookup = ("      where: {\n        id: fineId,\n        tenant_id: actor.tenantId,\n"
               "        ...(await ownBorrowerFineWhere(prisma, actor)),\n      },\n")
add('tenant:fileLibraryFineAppeal:fine', 'tenant-predicate', FA, fine_lookup,
    fine_lookup.replace("        tenant_id: actor.tenantId,\n", ''),
    'fileLibraryFineAppeal: the tenant predicate is removed from the fine lookup')
add('borrower:fileLibraryFineAppeal:fine', 'borrower-predicate', FA, fine_lookup,
    fine_lookup.replace("        ...(await ownBorrowerFineWhere(prisma, actor)),\n", ''),
    'fileLibraryFineAppeal: the caller-borrower predicate is removed from the fine lookup')

reserve_scoped = "    const scoped = { id: dto.target_id, tenant_id: actor.tenantId };\n"
add('tenant:reserveLibraryTarget:target', 'tenant-predicate', RESERVE, reserve_scoped,
    "    const scoped = { id: dto.target_id };\n",
    'reserveLibraryTarget: the tenant predicate is removed from the target lookups')

own = "    if (!who.delegated && !ownsIt) {\n"
add('guard:cancel:ownership', 'guard', C, own, "    if (false) {\n",
    'cancelLibraryReservation: the ownership check is removed (any borrower of the school may cancel)')

loan_scope = ("    const scopeWhere =\n"
              "      libraryRecordScopeWhere<Prisma.library_loansWhereInput>(scope);\n")
add('school:resolveFineSource:library_loans', 'school-scope', F, loan_scope,
    "    const scopeWhere = {} as Prisma.library_loansWhereInput;\n",
    'resolveFineSource: the school scope is removed from the LOAN source lookup')
loan_tenant = "        where: { id: dto.source_id, tenant_id: actor.tenantId, ...scopeWhere },\n"
add('tenant:resolveFineSource:library_loans', 'tenant-predicate', F, loan_tenant,
    "        where: { id: dto.source_id, ...scopeWhere },\n",
    'resolveFineSource: the tenant predicate is removed from the LOAN source lookup')

out = ROOT / 'backend/test/support/library-mutations.json'
rendered = json.dumps(
    {'version': 1,
     'note': 'Single-site mutations of the BPA-LIBRARY production helpers, generated by '
             'scripts/library-mutation-catalogue.py. Run them with '
             'node scripts/library-mutation-proof.mjs; the verdicts are in '
             'library-mutation-receipts.json.',
     'mutants': mutants}, indent=2) + '\n'
if '--check' in sys.argv:
    if not out.exists() or out.read_text() != rendered:
        print('FAIL: backend/test/support/library-mutations.json is stale; '
              'run python3 scripts/library-mutation-catalogue.py')
        sys.exit(1)
    print(f'PASS: the catalogue is current ({len(mutants)} mutants)')
    sys.exit(0)
out.write_text(rendered)
by_kind = {}
for m in mutants:
    by_kind[m['kind']] = by_kind.get(m['kind'], 0) + 1
print(len(mutants), by_kind)
