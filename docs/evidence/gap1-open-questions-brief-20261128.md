# Gap 1: six open questions against the signed ADR-007 text

Decision brief, 2026-11-28. Documentation only; no decision, signature, receipt,
activation or implementation change. “Best-supported” below is a reading of
existing text, not an exercise of owner authority.

## Sources and limits

ADR line numbers refer exclusively to the read-only file
`/Users/milto/Projects/BrightPath-runtime/work/w-devtip/docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`.
The whole of §§5–7 and acceptance criteria was read. The answer sheet and build
list are from that same w-devtip clone, under `docs/product/owner-decisions/`;
their own notices say they are not signed and add no ADR rule. Code references
are relative to this working clone. Parts B and D are historical worker records,
not fresh test evidence: `p2-gap1-b-release-authority-order-20261128.md`:12–33,
67–115 and `p2-gap1-d-cohort-contains-baseline-20261128.md`:114–191,215–228.
No historical passing/failing test result is claimed as rerun here.

“Cost” means concrete affected boundaries, fixtures and assertion sites, not a
speculative elapsed-time estimate. New negative assertions are additions, not
permission to delete existing coverage. Fixture-level proofs and an executable
practice target are different things.

## 1. Cohort classification and the race battery

### (a) Signed sentences

> ADR:207 - D-CP-4 Root versus online keys: following O §3 literally, widening, re-enable,
> ADR:208   recovery, cohort widening and key revocation require a receipt verifiable
> ADR:209   against the root key. An online owner key may sign only narrowing transitions
> ADR:210   and disable receipts. Helpers that accept OWNER_APPROVER for WIDEN or
> ADR:211   ANTI_ROLLBACK must require the root-key class.
> ADR:212 - D-CP-5 Cohort changes: classification uses the resulting effective authority,
> ADR:213   not list size. A change that selects any wider baseline, profile or
> ADR:214   population for any principal is widening (D-CP-4). Each revision updates the
> ADR:215   revision, fence and exclusion atomically in one serializable transaction.

> ADR:229 - D-CP-8 Cohort change receipt: a cohort change that widens any principal's
> ADR:230   effective authority needs a root-class signature (D-CP-4) on a
> ADR:231   `brightpath.release-cohort-change.v1` document naming the target key, the
> ADR:232   cohort id, the expected and new revision and the digest of the new
> ADR:233   membership. Narrowing and disable of a profile transition remove authority and
> ADR:234   need no fresh signature (O §3): the owner's MFA stepped-up operator session,
> ADR:235   or the abort signal bound in the exact manifest, is enough, exactly as D-CP-3
> ADR:236   records. A cohort removal is not narrowing of a profile transition: D10-3
> ADR:237   gives removals the emergency-disable signature, so an operator session or an
> ADR:238   abort signal never removes a cohort member. The server, never the
> ADR:239   document, classifies the change by D-CP-5 effective authority. The revision,
> ADR:240   the fence and exclusion update atomically, and a stale expected revision is
> ADR:241   refused.

> ADR:656 Each manifest is a complete profile, never a delta to union with another
> ADR:657 manifest. For one exact selection context the algorithm is:
> ADR:658
> ADR:659 1. select the one compatible `STAGED` manifest only when the current durable
> ADR:660    cohort assignment exactly matches its scope and revision;
> ADR:661 2. otherwise select the one compatible cohort-free `ENABLED` manifest, which
> ADR:662    may only be the `PUBLICATION` baseline: no cohort-free `ENABLED` manifest
> ADR:663    may serve a `TENANT` or `SCHOOL` operation (D10-3); and
> ADR:664 3. deny when there is no match or more than one match at either tier.
> ADR:665
> ADR:666 The database uses serializable/CAS admission plus exclusion/uniqueness rules so
> ADR:667 concurrent transitions cannot create overlapping selectable manifests. A staged
> ADR:668 profile replaces the enabled baseline for its cohort; operation sets are never
> ADR:669 merged, and admission checks that a cohort manifest's enabled set contains the
> ADR:670 publication baseline's `PUBLICATION` set (D10-9). Public/pre-auth traffic is
> ADR:671 served by that cohort-free `ENABLED` `PUBLICATION` baseline, never by a
> ADR:672 publication-host or publication-channel selector: A6 is not adopted and the
> ADR:673 manifest schema gains no such field (A6 non-adoption; D10-9 option (a)). Its
> ADR:674 production enablement has one precondition (D10-9): every legacy account is
> ADR:675 disabled or restricted, because the baseline is public to every tenant in the
> ADR:676 deployment. Its membership constraints are binding too (D10-9): the baseline
> ADR:677 reads no tenant data, answers no enumeration question because its responses are
> ADR:678 opaque, is rate-limited, and carries its declared effect and idempotency
> ADR:679 contract. An operation that fails any of those constraints is refused admission
> ADR:680 to the baseline, and the refused set is exactly username lookup, passkey flows,
> ADR:681 contact or lead capture and any `TENANT` or `SCHOOL` operation (D10-9).
> ADR:682 For the three `PRE_PRINCIPAL` operations listed in §7: (i) a request to any of
> ADR:683 them is served by the cohort-free `ENABLED` `PUBLICATION` baseline of the
> ADR:684 deployment target that receives it, and by no other manifest; (ii) the baseline
> ADR:685 and every cohort manifest each list all three, because manifests are complete,
> ADR:686 never merged, and a cohort manifest's enabled set contains the baseline's
> ADR:687 `PUBLICATION` set; (iii) a cohort manifest whose enabled set lacks any of the
> ADR:688 three is refused admission, and a cohort manifest's `DISABLED → STAGED`
> ADR:689 transition is refused unless the baseline of the same deployment target is
> ADR:690 `ENABLED` at that moment.

### (b) Present code

`release-authority-cohort-authority.helper.ts`:113–135 puts each listed operation
into a canonical tuple with channels, policy limits, the entire manifest scope,
surface/channel and stream bounds. `authorityOf`:139–155 selects once using the
actor's cohort, then returns that selected manifest's tuples. It does not ask
which manifest serves each operation's own scope. `release-authority-widening.helper.ts`:31–42
calls any new tuple for any affected principal widening; equal and proper subsets
share `NARROWING_OR_EQUAL`, and unresolved inputs give `INDETERMINATE`.
`release-authority-cohort-change.helper.ts`:136–162 chooses ROOT versus ONLINE_OWNER
from that classification, refusing an online signature for widening.

The race's conforming PUBLICATION baseline and TENANT pilot admission/staging
assertions are at `adr007-control-plane-race.integration.spec.ts`:553–595. Its
online addition expects COMMITTED/NARROWING_OR_EQUAL/revision 1 at 608–613 and
an assignment row at 622; removal expects online refusal at 630, root widening
commit at 638–642 and fence +2 at 643. These are source assertions, not results
of a database run in this brief.

### (c) Readings, changes and assertion provenance

1. Effective executable authority, per operation and principal. PUBLICATION
   traffic continues to use the baseline even for a cohort member; listing the
   three in the cohort does not make that cohort their serving authority.
   The baseline PUBLICATION set counts as retained public authority, not as a
   newly scoped TENANT grant or a loss when cohort membership changes. A newly
   served TENANT operation is nevertheless new authority: baseline-to-pilot
   addition is WIDENING, not narrowing. Removing the only TENANT grant can narrow
   back to publication-only authority; it must still obey the removal-signature
   rule (D-CP-8), independently of classification.
   Cost: make authority comparison model operation-specific selection (including
   the baseline-only three); integrate D10-3; test public authority unchanged by
   membership, business grant addition, removal, equal revision and genuine
   subset changes. Rewrite the race's named “narrowing addition / wider fallback”
   expectations, not its valid admission and staging preconditions. Its particular
   narrowing claim and wider-publication-fallback claim are earlier-code premises,
   not signed sentences. Root on actual widening is directly backed by D-CP-4/5/8.
   A retained online-narrowing test needs a genuinely reducing/equal transition
   between applicable staged authorities, not new TENANT authority from baseline.
2. Conservative whole-profile tuple equality as today. D-CP-5 does not prescribe
   a tuple representation; treating any scope/policy change as potentially wider
   is fail-closed. It explains both directions being WIDENING in the current
   comparator, but does not prove that the resulting *served* authority widened:
   §6 says the three are never served by the cohort. Cost: keep comparator, make
   the race addition an online refusal and a separate root commit; keep later
   revision/fence assertions after that root commit. Add tests exposing the
   conservative false-positive on public tuples; the reverse WIDENING assertion
   has no signed sentence requiring it for this publication-only fallback.
3. Operation-id subset or cohort-size comparison that calls this addition
   narrowing. A smaller list once looked narrower against a TENANT “baseline”;
   containment now forces baseline ⊆ cohort and D10-3 forbids that business-data
   baseline. Dropping scope/policy dimensions could hide a real widening.
   Cost would be weakening classifier tests (`adr007-control-plane.spec.ts`:106–116)
   and signed D-CP-5 protections. This is an apparent historical reading, not a
   reading that survives the full signed text.

### (d) Best-supported reading

Reading 1 matches “resulting effective authority” and the explicit baseline-only
serving rule. The online addition in this race is not a narrowing scenario the
signed text describes. The ADR permits online narrowing, not this example of it.
It does not specify an exact grant partial order for every policy dimension;
the smallest residual question is which demonstrably authority-reducing staged
replacement should exercise online narrowing. No ADR amendment is needed to
stop asserting that a new business grant narrows authority.

## 2. Practice generator and an evidence-only proof

### (a) Signed sentences and engineering records

> ADR:576 Authoring and admission are evidence production, not runtime activation states.
> ADR:577 A candidate manifest is either rejected with typed findings or receives an
> ADR:578 immutable admission receipt proving schema, signature, provenance, catalogue,
> ADR:579 dependency, compatibility and policy validation. An admitted manifest begins
> ADR:580 runtime life as `DISABLED`.
> ADR:581
> ADR:582 A written owner receipt is required before every transition to `ENABLED` in any
> ADR:583 environment, and in production also before the transition that first exposes a
> ADR:584 `TENANT` or `SCHOOL` operation to a real cohort (`DISABLED → STAGED` of the
> ADR:585 first-school cohort manifest), because that cohort never leaves `STAGED` and

> ADR:682 For the three `PRE_PRINCIPAL` operations listed in §7: (i) a request to any of
> ADR:683 them is served by the cohort-free `ENABLED` `PUBLICATION` baseline of the
> ADR:684 deployment target that receives it, and by no other manifest; (ii) the baseline
> ADR:685 and every cohort manifest each list all three, because manifests are complete,
> ADR:686 never merged, and a cohort manifest's enabled set contains the baseline's
> ADR:687 `PUBLICATION` set; (iii) a cohort manifest whose enabled set lacks any of the
> ADR:688 three is refused admission, and a cohort manifest's `DISABLED → STAGED`
> ADR:689 transition is refused unless the baseline of the same deployment target is
> ADR:690 `ENABLED` at that moment.

> ADR:1104   AC-012's `ENABLED` clause has no such limit. In that clause, "all owner
> ADR:1105   decisions at the top of this ADR" are TRUST-R2 acceptance and the LB-10
> ADR:1106   decisions D10-1 to D10-9; the owner acts that the top of this ADR introduces
> ADR:1107   with "Separately" are not among them. Even after those decisions have their
> ADR:1108   receipts, no manifest reaches `ENABLED` in any environment (production, pilot, staging or
> ADR:1109   practice) without that manifest's own written live-activation receipt from
> ADR:1110   the owner, and staging transitions are receipted as rehearsals. For this file

Answer sheet:28 says, verbatim: “**Practice proof:** fixture tests only. The practice generator stops staging a cohort (its own change, its own lane, after acceptance): a practice target has no `ENABLED` baseline. The end-to-end proof before launch is the staging rehearsal under the owner's receipt.”

Answer sheet:33 ends, verbatim: “Without that receipt it is proven by fixture tests only. The 2026-11-27 practice run cannot be repeated as it was run once this amendment is accepted (answers 3 and 4: a cohort cannot be `STAGED` on a target whose baseline is not `ENABLED`, and no practice baseline is enabled).”

Build list:44–46 says, verbatim:

> - Practice generator stops staging a cohort, because a practice target has no `ENABLED` baseline
>   (its own change, its own lane, after acceptance; sheet:28):
>   `deploy/selfhost/practice/gen-practice-release-root.mjs`.

### (b) Present code

`deploy/selfhost/practice/gen-practice-release-root.mjs`:183–191 emits admission
as DISABLED then raw SQL to STAGED with no ENABLED baseline. This bypasses
`release-authority-store-transition.helper.ts`:94–98, whose predicate at
`release-authority-transition.helper.ts`:94–131 requires the same target's
current verifying PUBLICATION baseline. Receipt authorization precedes it at
store-transition:89–93. `decideTransition`:84–85 disallows cohort ENABLED.

`release-auth-p2-gap2-admin-leaf.repo-contract.test.ts`:162 constructs a STAGED
row; 421–429 asserts 200 and a published own-school row.
`backend/src/release-catalogue/adr007-unregistered-route.practice.repo-contract.test.ts`:207–216
claims to represent the generated STAGED row; 493–496 asserts 200 and one handler
call. Its header-only positive at 537 and admin-leaf positives at 468–475,
513,544,574,589 also depend on that serving world. Part D's two named tests
are therefore not the whole downstream assertion cost.

### (c) Readings and costs

1. No served product operation on this no-receipt practice target. Admission
   may produce DISABLED cohort evidence and a STAGED publication candidate,
   but neither serves (§6). Keep independent healthy TCB probes, boot/refusal
   demonstrations and synthetic fixture tests: “nothing served” must not be
   mistaken for “no liveness or evidence possible.” Cost: remove the generator's
   cohort staging SQL effect, update its instructions and consumers to represent
   DISABLED honestly, assert registered 503 and handler-not-called instead of
   live practice success. Preserve school-isolation positive/negative coverage
   separately using labelled synthetic conforming baseline/cohort fixtures;
   it can no longer claim to read the actual generated selectable state.
   The 200/row/handler assertions above are inherited-code assertions for this
   practice world, not signed permissions. T3 order and T5 receipt refusals
   are signed requirements; their assertions must not be inverted.
2. Evidence-only fixture state. §5 explicitly distinguishes authoring/admission
   from activation, so fixtures can exercise gates with hypothetical signed-test
   inputs without creating runtime authority. Cost: split “generator output is
   DISABLED/refused” contract tests from “given a receipted ENABLED baseline and
   STAGED cohort” unit/integration fixtures; preserve existing behavioral
   assertions in the latter, with accurate names and provenance. This is not a
   new activation state or an alternative way for the practice stack to serve.
3. Actually serve a STAGED cohort in practice without its baseline ENABLED,
   or enable the baseline on a disposable stand-in instead of an owner's receipt.
   Neither survives T3/T5; a test-key envelope cannot establish owner authority.
   Cost would be bypassing signed order/receipt assertions, not merely fixing a
   fixture. There is no text-supported `EVIDENCE_ONLY` selectable runtime state.

### (d) Best-supported reading

Readings 1 and 2 coexist: registered refusal on the actual practice target,
fixture-only positive proof, and an owner-receipted staging rehearsal for
end-to-end service. The answer sheet expressly resolves the historical run's
fate. No missing owner decision is needed to interpret this; a real rehearsal
receipt remains an owner act, not something this brief supplies.

## 3. D10-3 and tier 2

### (a) Exact selection rule

> ADR:656 Each manifest is a complete profile, never a delta to union with another
> ADR:657 manifest. For one exact selection context the algorithm is:
> ADR:658
> ADR:659 1. select the one compatible `STAGED` manifest only when the current durable
> ADR:660    cohort assignment exactly matches its scope and revision;
> ADR:661 2. otherwise select the one compatible cohort-free `ENABLED` manifest, which
> ADR:662    may only be the `PUBLICATION` baseline: no cohort-free `ENABLED` manifest
> ADR:663    may serve a `TENANT` or `SCHOOL` operation (D10-3); and
> ADR:664 3. deny when there is no match or more than one match at either tier.
> ADR:665
> ADR:666 The database uses serializable/CAS admission plus exclusion/uniqueness rules so
> ADR:667 concurrent transitions cannot create overlapping selectable manifests. A staged
> ADR:668 profile replaces the enabled baseline for its cohort; operation sets are never
> ADR:669 merged, and admission checks that a cohort manifest's enabled set contains the
> ADR:670 publication baseline's `PUBLICATION` set (D10-9). Public/pre-auth traffic is
> ADR:671 served by that cohort-free `ENABLED` `PUBLICATION` baseline, never by a
> ADR:672 publication-host or publication-channel selector: A6 is not adopted and the
> ADR:673 manifest schema gains no such field (A6 non-adoption; D10-9 option (a)). Its
> ADR:674 production enablement has one precondition (D10-9): every legacy account is
> ADR:675 disabled or restricted, because the baseline is public to every tenant in the
> ADR:676 deployment. Its membership constraints are binding too (D10-9): the baseline
> ADR:677 reads no tenant data, answers no enumeration question because its responses are
> ADR:678 opaque, is rate-limited, and carries its declared effect and idempotency
> ADR:679 contract. An operation that fails any of those constraints is refused admission
> ADR:680 to the baseline, and the refused set is exactly username lookup, passkey flows,
> ADR:681 contact or lead capture and any `TENANT` or `SCHOOL` operation (D10-9).

> ADR:1006 - **RELEASE-AUTH-AC-004 — Deterministic selection:** tests cover overlapping
> ADR:1007   selectors, concurrent activation, staged replacement versus enabled baseline,
> ADR:1008   tenant/school switching, resource movement, cohort revision, credential-channel
> ADR:1009   mismatch and caller-supplied selector attempts. Ambiguity always denies. The
> ADR:1010   failing observation is concrete and names the component: the
> ADR:1011   `release-authority` selection engine (§6) refuses with a typed
> ADR:1012   `SELECTION_AMBIGUOUS:<tier>` finding when two manifests match one selection
> ADR:1013   context at either tier, with `SELECTION_NO_MATCH` when none matches, and with
> ADR:1014   `SELECTION_CALLER_SUPPLIED` for a caller-supplied selector, while the profile
> ADR:1015   state, monotonic fence and audit/outbox rows stay unchanged. An ambiguity that
> ADR:1016   resolves to one manifest, or a refusal that changes state before denying, does
> ADR:1017   not pass.

### (b) Present code

`profile-selector.helper.ts`:88–94 filters only ENABLED plus cohort-null;
`SelectableManifest` has no verified scope field (`release-authority.types.ts`:196–213).
`release-authority-trust.helper.ts`:45–50 drops a wrong PUBLICATION key but
retains TENANT/SCHOOL ENABLED rows. `release-authority-decision.helper.ts`:108–121
passes scope-filtered execution candidates to that selector; a signed TENANT
row with no cohort can therefore serve a TENANT execution. The publication-key
spec explicitly retains such a row at 135–145. That retention at a trust filter
is not by itself a proof of serving; the gate positives below are.

### (c) Readings, counts and costs

1. Tier 2 only PUBLICATION; business service requires tier-1 STAGED cohort.
   Cost: enforce this on verified scope/operation at selection or candidate
   projection, not mutable scope columns, and cover both gate and profile-read
   callers plus cohort-authority classification. Add negative TENANT and SCHOOL
   cohort-free cases and positive receipted-baseline/staged-cohort replacements.
   Keep selector ambiguity, fence and resource-isolation coverage.
2. Generic selector may choose any ENABLED row, but downstream gate must deny
   TENANT/SCHOOL at tier 2. This is an implementation-location reading only;
   service semantics must equal reading 1. Cost: pass selection tier to every
   consumer that can serve, test profile-read and authority comparator as well
   as HTTP, and ensure no lower-layer use treats a generic selection as authority.
   Generic selector positives can remain with documented limited semantics.
3. ENABLED TENANT/SCHOOL baselines may serve. This matches earlier fixtures,
   not the signed sentence. Keeping it as product behavior requires changing
   ADR:661–663 (and reconciling 679–681) under a new owner signature; that is not
   necessary because readings 1/2 work, and is not proposed here.

Reproducible grep-style inventory, not an invented failure count:
`search_files(path="backend/src/release-authority", file_glob="*.spec.ts",
pattern="state: 'ENABLED'|cohort: null|ENABLED_BASELINE", output_mode="count")`
returned matching-line counts below. A matching line is not an assertion and
can be a legal PUBLICATION fixture. The five inspected selector/gate/serve
files also have these literal `expect(` site counts (Python regex
`\bexpect\(`); repeated `it.each` executions are not multiplied:

| file in backend/src/release-authority | baseline-marker matching lines | literal expect sites |
| --- | ---: | ---: |
| release-auth-ac-004.selector.spec.ts | 4 | 22 |
| release-auth-ac-006-007.gate.spec.ts | 2 | 23 |
| release-auth-ac-006.execution-registry.spec.ts | 2 | 16 |
| release-auth-envelope-e2e.spec.ts | 1 | 37 |
| adr007-preprincipal-publication-key.spec.ts | 1 | 5 |

Other nonzero matching-line counts from the same search: control-plane 1;
preprincipal-containment 1; preprincipal-ac012-receipt 1; preprincipal-label 1;
key-revocation 1; owner-receipt.cov 1; store.cov 4; control.controller 3;
snapshot-bound 2; profile-read.cov 2 (each name has the existing `adr007-` or
`release-authority-` prefix shown by the source search). These are audit
candidates, not a claim all those assertions violate D10-3.

Concrete assertion replacement cost if the inspected serving fixtures are left
as cohort-free business manifests:

| file | assertion sites and required disposition |
| --- | --- |
| release-auth-ac-006-007.gate.spec.ts | 319–320 (2 sites), 350/357 (2), 669 (1): success/body become registered refusal; 573's mutation count (1) becomes no mutation. Other fence/reached-handler tests need conforming fixtures to keep testing their intended boundary. |
| release-auth-envelope-e2e.spec.ts | 473–475 (3), 538–539 (2): success/body/handler-call become refusal/no call; 490 (1) must no longer claim the handler ran on this invalid fixture. |
| release-auth-ac-006.execution-registry.spec.ts | 465–470 (1): completed admission becomes refusal. 428–434 (1 shared setup assertion) changes only if invalid rows are filtered at trust rather than later. |
| adr007-preprincipal-publication-key.spec.ts | 141–145 (1): TENANT retention changes only for trust-layer enforcement. It is not a serving assertion. |
| release-auth-ac-004.selector.spec.ts | 71–75,79–86,120–122 (3): generic baseline selection stays valid with PUBLICATION fixtures or a downstream enforcement reading; these untyped `op` fixtures do not themselves assert TENANT service. |

These are exact named static sites, not an exhaustive predicted test-run total.
There is no unique repository-wide “assertions that must change” count: converting
serving fixtures to conforming staged cohorts can preserve all positive business
assertions; keeping fixtures fixed requires the listed refusal rewrites and
changes where other tests stop. Lexical grep counts cannot decide that design.
The required semantic change is zero permitted TENANT/SCHOOL tier-2 serves.
The positives' release/fence/isolation intent is backed by AC-004/007, but their
cohort-free business baseline premise is only earlier code, explicitly forbidden
by 661–663. Generic PUBLICATION selection is backed by the signed tiers.

### (d) Best-supported reading

Reading 1 expresses the literal tier rule; reading 2 can implement the same
boundary if every consumer denies before service. The text decides the behavior,
not the helper signature. The existing business-baseline service scenarios are
forbidden. A fixture-only migration and preservation of their behavioral
assertions is possible; the ADR does not demand blanket assertion deletion.

## 4. Which pre-principal id list is authoritative?

### (a) Signed sentences

> ADR:748 This ADR admits exactly three operations as `PRE_PRINCIPAL`:
> ADR:749 `auth.bff.web_session_login` (sign-in), `auth.bff.web_session_refresh` (refresh)
> ADR:750 and `auth.bff.web_session_logout` (revoke). No other operation is `PRE_PRINCIPAL`
> ADR:751 until an amendment of this ADR names its id; a catalogue `scope_kind` of
> ADR:752 `PRE_PRINCIPAL`, an operation class, a route prefix or a decorator never makes
> ADR:753 an operation `PRE_PRINCIPAL` on its own.
> ADR:754
> ADR:755 The three are portal-only: each declares `BFF_SESSION` as its only
> ADR:756 `credential_channel`. The baseline's existing `surface_channel` field is fixed
> ADR:757 to `{ surface: PORTAL, channel: web-production }`, and a request to any of the
> ADR:758 three is compared against that fixed value, set by its operation id and never
> ADR:759 read from the request; no field is added to the manifest schema and no
> ADR:760 caller-supplied value selects it.

> ADR:394 The trusted computing base (TCB) is exactly:
> ADR:395
> ADR:396 1. the strict schema/signature/boot-policy verifier;
> ADR:397 2. the boot-policy, key-revocation and authoritative clock/effective-window
> ADR:398    reader;
> ADR:399 3. the deployed-artifact/catalogue identity probe;
> ADR:400 4. the manifest admission and activation compare-and-swap engine;
> ADR:401 5. the durable profile-generation/fence reader and operation gate;
> ADR:402 6. the append-only control-plane audit/outbox writer;
> ADR:403 7. the disable-only incident recovery path; and
> ADR:404 8. tenant-data-free liveness/readiness probes.
> ADR:405
> ADR:406 The corresponding control-plane operations are authenticated under their exact
> ADR:407 boot-policy class; they are not tenant-profile operations. They cannot read or
> ADR:408 mutate ordinary tenant business data, initiate a provider effect, issue a byte
> ADR:409 capability or expand their own list. Adding a ninth component or a new exempt
> ADR:410 operation requires a new boot-policy version, provenance, owner approval and the
> ADR:411 complete TCB adversarial suite.

### (b) Present code

`release-authority-execution-registry.helper.ts`:76–80 repeats a handwritten Set
of the three, used at 230–236,253–263. The vocabulary's actual list lives in
`backend/src/common/release-operation-authentication-class.helper.ts`:36–41,
not in `release-catalogue.entries.ts`; the latter consumes that vocabulary.
`release-authority-pre-principal.helper.ts`:11–29 imports both vocabulary and
entries to translate dotted ids into `backend:<binding>` execution ids, refusing
missing/duplicate mapping via `unresolved-pre-principal:<id>`.
`manifest-admission.helper.ts`:17,470–477 depends on that projection.

### (c) Readings and costs

1. One frozen data list inside the measured verifier component, projected outward
   to registry and catalogue validation. Cost: move the literal closed data to a
   small dependency-free measured module (or existing measured types module),
   remove the other handwritten list, adapt Set/array consumers, preserve the
   three exact ids, and explicitly measure any executable translation. Add an
   equality-to-signed-three test, missing/duplicate-mapping refusal and mutation
   of the list's measured bytes. Membership assertions in
   `adr007-preprincipal-label.spec.ts` and
   `release-catalogue-authentication-class.spec.ts`:53 remain true; only imports
   and test fixtures change. Their closed membership is signed, not optional.
2. Keep the vocabulary list as sole source, but bring its runtime dependency and
   translation closure under independent measurement (question 5). Cost: registry
   uses that source, boot measurement/provenance updated, corruption adversaries
   cover new measured modules. Same behavioral assertions remain unchanged.
3. Use the registry Set as sole source. It is not currently measured and imports
   authentication/controller infrastructure. Cost: extract its closed data into
   a measured leaf, then consume it outward (equivalent to reading 1), or measure
   the larger closure (reading 2 with more coupling). Directly importing the
   registry into the verifier merely replaces one unmeasured dependency with
   another; it does not repair the boundary.
4. Derive membership from all entries labelled PRE_PRINCIPAL. 751–753 forbids
   this as the source of authority. Cost would be changing signed-membership
   rejection assertions, so this is not a conforming option. Catalogue bindings
   may translate an already closed list; they cannot create its members.

### (d) Best-supported reading

The signed three are the semantic source; neither existing module is made
canonical by the ADR. A single measured data leaf with outward consumers or a
properly measured vocabulary projection works. The text does not decide the
file location. Smallest engineering question: measured data extraction or measured
vocabulary closure? No owner decision on membership is missing.

## 5. TCB measurement boundary

### (a) Signed sentences

> ADR:330 An immutable boot-policy bundle is provisioned independently of both manifests.
> ADR:331 Its exact bytes and digest bind:
> ADR:332
> ADR:333 - the verifier executable/bundle digest and accepted manifest-schema digests;
> ADR:334 - trusted key IDs, algorithms and **public verification material**, where every
> ADR:335   trusted key ID is registered for exactly one environment (RC-5, D10-1);
> ADR:336 - action-specific signer roles and quorum rules;
> ADR:337 - the key-registry/revocation root and recovery-root identity;
> ADR:338 - the exact Vercel project/environment identities to which it applies; and
> ADR:339 - the closed list of trusted control-plane `catalogue_operation_id` values.

> ADR:377 The boot-policy digest and root verification material are installed through an
> ADR:378 owner-controlled protected Vercel configuration/release path and are checked
> ADR:379 against the reviewed source/build receipt before readiness. Neither an artifact
> ADR:380 manifest nor a profile manifest may declare a new trusted key, algorithm,
> ADR:381 quorum, verifier, schema, environment or control-plane operation. Updating the
> ADR:382 boot policy requires a separately authenticated, content-addressed deployment
> ADR:383 and owner receipt; it is never an ordinary profile transition.

> ADR:394 The trusted computing base (TCB) is exactly:
> ADR:395
> ADR:396 1. the strict schema/signature/boot-policy verifier;
> ADR:397 2. the boot-policy, key-revocation and authoritative clock/effective-window
> ADR:398    reader;
> ADR:399 3. the deployed-artifact/catalogue identity probe;
> ADR:400 4. the manifest admission and activation compare-and-swap engine;
> ADR:401 5. the durable profile-generation/fence reader and operation gate;
> ADR:402 6. the append-only control-plane audit/outbox writer;
> ADR:403 7. the disable-only incident recovery path; and
> ADR:404 8. tenant-data-free liveness/readiness probes.
> ADR:405
> ADR:406 The corresponding control-plane operations are authenticated under their exact
> ADR:407 boot-policy class; they are not tenant-profile operations. They cannot read or
> ADR:408 mutate ordinary tenant business data, initiate a provider effect, issue a byte
> ADR:409 capability or expand their own list. Adding a ninth component or a new exempt
> ADR:410 operation requires a new boot-policy version, provenance, owner approval and the
> ADR:411 complete TCB adversarial suite.

> ADR:993 - **RELEASE-AUTH-AC-002 — Independent trust root:** replacement of verifier,
> ADR:994   boot-policy, schema, public verification material, key ID, algorithm, quorum,
> ADR:995   project/environment or catalogue bytes without the separately authenticated
> ADR:996   boot-policy update fails readiness. A self-declared manifest key proves
> ADR:997   nothing.

> ADR:1018 - **RELEASE-AUTH-AC-005 — Fixed TCB:** removing/corrupting each of the eight TCB
> ADR:1019   components—including clock denial, rollback and boundary skew—fails safely;
> ADR:1020   attempts to add an exempt operation, perform a tenant effect, widen scope or
> ADR:1021   let the TCB authorize itself fail mutation/adversarial tests and boot-policy
> ADR:1022   verification. The failing observation is concrete and names the component:
> ADR:1023   with one component removed or corrupted, readiness reports `down` with
> ADR:1024   `TCB_COMPONENT_UNAVAILABLE:<component>` — the verifier
> ADR:1025   (`...:verifier`), the boot-policy/clock reader (`...:boot-policy-reader`), the
> ADR:1026   artifact/catalogue identity probe (`...:catalogue-probe`), the admission
> ADR:1027   compare-and-swap engine (`...:admission-cas`), the profile-generation/fence
> ADR:1028   reader (`...:fence-reader`), the audit/outbox writer (`...:audit-writer`), the
> ADR:1029   disable-only recovery path (`...:disable-only-recovery`) or the
> ADR:1030   liveness/readiness probes (`...:liveness-probes`) — and no profile, fence or
> ADR:1031   audit/outbox row changes. An attempt to add a ninth exempt or control-plane
> ADR:1032   operation is refused by `CONTROL_PLANE_LIST_NOT_EXACT`, an attempt by the TCB
> ADR:1033   to authorize itself or to sign an admission is refused by
> ADR:1034   `SIGNER_UNAUTHORIZED`, and a tenant effect or widened scope from a TCB path is
> ADR:1035   refused with `TCB_SCOPE_VIOLATION` before any handler runs. A component whose
> ADR:1036   failure is only logged while traffic continues does not pass.

### (b) Definition and enforcement today

The requested `MANIFEST_VERIFIER|measured` search over
`backend/src/release-authority` and `scripts` was performed with file search
and a read-only Python equivalent printing its first 20 sorted-path matches
(the equivalent avoids shell grep/head). It locates
`production-boot-probe.helper.ts`:36,40,61,119,143. Its operative rules are:

> production-boot-probe.helper.ts:36 /** Module basenames (relative to this directory) measured for each TCB component. */
> production-boot-probe.helper.ts:61 // Split out of the admission service (same code, same component): it must stay measured.
> production-boot-probe.helper.ts:164 /** sha256 over the canonical {module: sha256(bytes)} map; null if any module is absent. */

`TCB_MODULES`:40–48 measures verifier, admission, shape, canonical, installation
receipt/signer and owner-receipt modules. It does not recursively walk imports.
The other seven component arrays are at 49–80. Probe:119–135 computes verifier
and component digests; `measureModules`:165–178 hashes each listed file only.
`boot-policy-verifier.helper.ts`:135–136 compares verifier identity; 227–239
requires the exact component list and refuses missing/corrupted measured digests.
Thus measuring `manifest-admission.helper.ts` does not measure its newly imported
helper, catalogue entries or vocabulary. Existing unmeasured helpers are prior
debt, not permission to extend it.

### (c) Conforming readings and cost

1. Closed ids as data inside a measured component, with executable admission
   mapping also measured or derived from independently authenticated build
   catalogue inputs. Cost: extract small data/translation leaves, update component
   arrays when needed, regenerate independent measurements and build provenance,
   test tampered ids/bindings/helpers fail before readiness. Preserve the eight
   component identities and all closed-id/admission assertions.
2. Add imported modules to the measured set of the existing verifier or
   catalogue-probe component, following the probe's explicit same-component rule
   at 61. Cost: include the effective transitive runtime closure, not merely the
   entries file's top-level bytes; update expected digest fixtures and independent
   reviewed build evidence, run full applicable TCB adversaries. Existing TCB
   corruption tests must retain their refusal assertions; add one-byte mutations
   of the new files. Module additions do not automatically create a ninth
   functional component, but cannot be self-authorized by candidate manifests.
3. Eliminate direct source imports and pass an independently measured/authenticated
   catalogue projection as data. Cost: wire immutable reviewed inputs through
   admission contracts, bind exact catalogue digest, test forged/unknown/duplicate
   projections and absent evidence fail closed; retain a measured closed-id rule.
   This can avoid measuring the whole business catalogue source as verifier code,
   not avoid validating the input. Merely injecting untrusted request data fails.
4. Treat the import as harmless because its importer is hashed. Not conforming:
   hashing file A does not bind imported B. No existing signed sentence allows
   this; accepting it weakens AC-002/005 adversarial assertions.

For every conforming option, changed verifier/component bytes must match the
independently authenticated policy/build/receipt path. If that changes a deployed
boot policy, §2 requires its own content-addressed authenticated deployment and
owner receipt; a docs/code change cannot perform that act. A truly new ninth
component/exemption also requires the specific §2 provenance, owner approval and
complete TCB suite. Updating a module list is not itself installation approval.

### (d) Best-supported reading

Measured closure or independently authenticated data boundary, not an unmeasured
runtime import. The text fixes the independent identity guarantee and eight
functional components, not exact module basenames. It leaves the mechanism
among options 1–3 to engineering; the smallest choice is where the closed data
and executable mapping should be independently bound. No ADR edit is required.

## 6. T2 evidence binding and evidence production

### (a) Signed sentences and binding definition

> ADR:576 Authoring and admission are evidence production, not runtime activation states.
> ADR:577 A candidate manifest is either rejected with typed findings or receives an
> ADR:578 immutable admission receipt proving schema, signature, provenance, catalogue,
> ADR:579 dependency, compatibility and policy validation. An admitted manifest begins
> ADR:580 runtime life as `DISABLED`.

> ADR:603 A transition of the `PUBLICATION` baseline to `ENABLED` is refused until the
> ADR:604 artifact set it binds serves the response rule for sign-in, refresh and logout
> ADR:605 stated in §7 (the subject-reference rule included).

> ADR:762 Sign-in reads only the signing-in subject's own tenant link, to bind the session
> ADR:763 to it, and refresh checks that binding; none of the three reads anything else a
> ADR:764 tenant owns. If that link is gone when refresh checks it, the refresh is refused
> ADR:765 and the session is ended. The single-use-token rule above governs the token-bound members of
> ADR:766 this class (recovery, setup and invitation); sign-in, refresh and revoke carry
> ADR:767 no such token, the email a sign-in request carries identifies only the account
> ADR:768 whose password is checked and selects no tenant, school, grant or scope, and
> ADR:769 the session's binding to the subject's own tenant link is the only tenant
> ADR:770 effect any of the three has.
> ADR:771
> ADR:772 A response of any of the three carries nothing beyond an opaque per-account
> ADR:773 subject reference, the CSRF token and the outcome; it carries no tenant, school
> ADR:774 or role content. The outcome is only whether the step succeeded or its typed
> ADR:775 refusal; the session's assurance level, a must-change-password flag and an
> ADR:776 MFA-required flag are not part of it, and a raw account identifier is never
> ADR:777 returned. The subject reference is derived with a server-held key. If the key
> ADR:778 is absent, sign-in and refresh are refused; a key is never generated at boot. That
> ADR:779 key is held only in the deployment's server-only secret store and does not
> ADR:780 rotate during release 1. A rotation is its own owner act, and its stated
> ADR:781 consequence is that every subject reference changes and each portal wipes its
> ADR:782 local data once.
> ADR:783
> ADR:784 Refresh includes no separate read of the CSRF token. The session status read
> ADR:785 (`auth.bff.web_session_status`) is not one of the three: it runs at stage two,
> ADR:786 and no operation id is added for it.
> ADR:787
> ADR:788 Revoke in this class is logout of the session in hand and nothing else. Revoke
> ADR:789 of a session by reference and a self-service "end all my sessions" stay
> ADR:790 disabled (LB-06-F11).

> ADR:1075 - **RELEASE-AUTH-AC-011 — Coexistence and provenance:** for every promoted
> ADR:1076   artifact and environment an immutable receipt binds the reviewed PR, the
> ADR:1077   canonical `dev` head, the two-parent `dev → main` merge, the git tree hash,
> ADR:1078   the catalogue digest, the ordered migrations and the generated-contract
> ADR:1079   digests; a missing, stale, mismatched or replayed receipt fails the promotion
> ADR:1080   gate and readiness, and a real old client outside the declared compatibility
> ADR:1081   window receives the typed recoverable response. The failing observation is
> ADR:1082   the gate or readiness refusal with any one receipt field changed, not a
> ADR:1083   suite that merely reports it exercised the states.

The binding type is not just a pair. Verbatim from
`backend/src/release-authority/release-authority.types.ts`:117–122:

    export interface RequirementEvidenceBinding {
      catalogue_operation_id: string;
      requirement_id: string;
      acceptance_id: string;
      evidence_digest: string;
    }

Build list:9 says, verbatim: “**Proof of T2's refusal:** an existing manifest evidence binding keyed by a requirement id for the pre-principal response rule (ADR:559 gives manifests "atomic requirement, acceptance and evidence bindings"). Until that binding exists the baseline cannot reach `ENABLED`: the default is denial.”

### (b) Present code

`profile-evidence-admission.helper.ts`:188–210 compares the entire binding
(including requirement and evidence digest) against the independently reviewed
contract, not just operation/acceptance presence. At 223–236 it checks digest
set equality and evidence recognition/freshness; the independent contract itself
binds artifact and catalogue at 169–173 (`release-authority.types.ts`:134–150).
These checks establish identity and reviewed provenance inputs, not the truth
of a response test from an arbitrary hash.

`release-authority-store-transition.helper.ts`:89–99 performs authorization and
T3 baseline order, then writes audit/fence/activation. It has no T2 response-proof
predicate. Part B:12–33 records the earlier missing requirement/acceptance ids;
this task says their registration is the profile-amendment lane's work. That
registration is not asserted as completed by this brief.

### (c) Readings and costs

1. Presence of an operation/acceptance pair suffices. It identifies the claimed
   criterion but cannot distinguish conforming artifact A from nonconforming B.
   It omits two fields of the type and can be reused against different bytes.
   Cost is small as a predicate but it does not implement “artifact set it binds
   serves”; tests accepting arbitrary hashes would only ratify earlier fixtures,
   not signed T2. This reading fails the full signed requirement.
2. Existing four-field binding plus independently reviewed artifact-specific
   evidence, rechecked when enabling. This matches the build-list mechanism
   without inventing a new manifest field. Cost: use the registered requirement
   and acceptance ids for all three execution-id projections; require exact
   recognized binding/digest and target/artifact/catalogue/compatibility linkage,
   ensure evidence current at STAGED→ENABLED and SUSPENDED→ENABLED under the
   transaction's live trust, and refuse absent/stale/other-artifact evidence
   without changing state/fence/audit. Admission-time verification alone cannot
   prove still-current evidence at a later transition.
3. Run the response proof at transition time and bind its result. Possible only
   with independently authenticated, exact-artifact evidence and safe sequencing;
   exercising sign-in itself changes sessions and depends on secrets. The ADR
   does not require the live transaction to execute this test. Cost: substantially
   larger orchestration and failure/uncertainty boundary, still needs immutable
   evidence. This is a mechanism variant, not a waiver or a new trust authority.

Evidence producer for reading 2: an unsigned test/build proof against the exact
artifact set, covering sign-in/refresh/logout response allowlist, opaque keyed
per-account subject reference, missing-key refusal/no boot-generated key, removed
tenant/role/raw-id/assurance/password/MFA fields, refresh broken-link refusal and
session termination, no separate CSRF read and logout-of-session-in-hand only.
Record the tested artifact/catalogue/commit/config/client-contract identity,
observations and negative/mutation cases; content-address that evidence and have
it independently reviewed in the admission contract and owner-reviewed activation
provenance. These are obligations of a producer, not a claim such an artifact-
bound producer already exists. CI may produce evidence; it does not sign.

Assertion cost: add T2 refusal/positive/mutation tests for both ENABLED edges;
update `adr007-preprincipal-ac012-receipt.spec.ts`'s valid-root commit fixtures to
carry genuine reviewed response-rule proof, retaining OWNER_RECEIPT_REQUIRED
negatives and successful receipted/conforming enablements. Existing root-receipt-
only commit premises recorded in part B:32–33 are earlier-code behavior, not a
signed exemption from T2. Preserve evidence equality, substitution and freshness
refusals in `adr007-evidence-compatibility-scope.spec.ts`:55–103 and
`profile-evidence-admission.helper.ts`:188–236; weakening them to pair matching
would discard signed provenance/atomic-evidence protections.

### (d) Best-supported reading

Reading 2: the existing type is sufficient as a carrier, not as self-proving
semantics. A pair alone is insufficient; even four arbitrary strings are not
proof. The text decides the response property and refusal, while the build list
chooses the existing binding. It does not define an artifact-bound evidence
producer's format or freshness/revalidation protocol. Smallest remaining
engineering question: which reviewed exact-artifact response-proof digest is
recognized by the independent admission contract at enablement? Registering ids
alone cannot answer that. No new owner signature on the ADR is needed to use
its existing evidence mechanism.
