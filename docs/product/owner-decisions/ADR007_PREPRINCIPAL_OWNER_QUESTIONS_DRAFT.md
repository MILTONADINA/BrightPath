# ADR-007 sign-in before a principal exists: the questions only the owner can answer

**DRAFT FOR THE OWNER, NOT A DECISION, NOT SIGNED.** Written 2026-11-28 by a worker for the CTO. It changes no file, receipt, key, profile or code. Answering it is not signing anything.

- ADR-007 is `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` ("ADR:line"). Its SHA-256, recomputed for this brief, is `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`, the value TRUST-R2 binds. This brief does not edit it.
- "OD:line" is `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`; "ADR5:line" is `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md`; "TRUST-R2:line" and "TRUST-R3:line" are the two receipts beside this file. Code paths are on this branch; nothing was run against a live system.
- Sources: the three reviews in `docs/evidence/adr007-preprincipal-draft-review*-20261128.md` and draft version 3, `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md`. You do not need to open them.

## What this is about

Today, when the backend runs in production mode, nobody can sign in. Sign-in, keeping a session alive ("refresh") and signing out all happen before the system knows who you are. Until then there is no "principal" (the signed-in person, with a school and a role). The ADR you signed says these steps run in a special class called "pre-principal". It does not say exactly how such a step is let through. Three drafts tried to write that rule. Each time a reviewer found that the draft had quietly picked one meaning of a sentence you signed. Picking a meaning is your call, so drafting has stopped.

Some words used below:

- **Baseline:** the small set of operations that must work before anyone is signed in. It is one signed list per server, used by every school on that server.
- **Cohort:** the group of real schools allowed onto the full product. The first school is the first cohort.
- **States:** a signed list starts "admitted" (checked, but off). It can then be STAGED (on for its cohort only) and then ENABLED (on for everyone it covers). Each step to ENABLED needs your written receipt.
- **Stage two:** the check that runs after sign-in. It confirms the person's school and cohort before any school data is touched.
- **CSRF token:** a secret value that the portal sends with each change request, so that another website cannot act in your name.

There are **six questions**. Each one asks what a sentence you already signed means. Answering takes about 30 to 45 minutes. You told the CTO (2026-11-28 11:28 CST): "for 'ADR answers' i will go with your recommendations". So each question ends with one recommended answer and its cost. You can accept the sheet in section 5 as it stands or change any line. Nothing here is urgent for local development. Development mode does not use these rules. Answering is not signing. One amendment text is written from your answers, reviewed once, and comes back to you for the signed acceptance.

How each recommendation was chosen, applying the rules in this order:

1. Prefer the reading that contradicts no other signed sentence.
2. If both readings survive, prefer the one that widens nothing: fewer operations before sign-in, less data in the answer, nothing new.
3. If both still survive, prefer the one that matches what is built and tested today.

## The six questions, in the order they must be answered

### 1. What may sign-in read, given "reads no tenant data"? (draft code O-1)

- **The question:** may sign-in look up which school group (tenant) the person belongs to so it can tie the session to it, and may it send that back?
- **What you signed:** ADR:670-673: "Its membership constraints are binding too (D10-9): the baseline reads no tenant data, answers no enumeration question because its responses are opaque, is rate-limited, and carries its declared effect and idempotency contract."
- **Reading A** (O-1a): sign-in may read only the signing-in person's own tenant link, to tie the session to it. It reads nothing else a school owns and sends no school data back.
- **Reading B** (O-1b): "tenant data" means school business records such as students or fees. Sign-in may also send back the person's own tenant id and role.
- **Reading C** (O-1c): word for word, nothing in the baseline may read any value tied to a tenant.
- **In the product:** under A, everyone with a valid password can sign in, refresh and sign out as the code works today. The answers must still change, because today they carry tenant id and role. Invitation preview stays out, because it shows a school name and a role. Under B, nothing changes in the answers. A stolen password then also reveals that account's tenant id and role to the attacker, even for an account outside any cohort. Under C, sign-in as built cannot be in the baseline. Sign-in would have to be redesigned to attach the school only after stage two, and nobody can sign in until that is done.
- **Built today:** login reads `tenant_id` and binds the session to it (`backend/src/auth/bff-session-lifecycle.helper.ts:121-133`). Refresh re-checks that binding (`:169-173`). The answer carries `tenantId` and `role` (`backend/src/auth/bff-web-session.response.ts:30-32`).
- **Recommended: A (rule 1).** B is ruled out by ADR:728-730: "Its responses are opaque, per-identifier plus coarse per-address budgets apply, and it offers no list or search (J-C11)." A tenant id and a role are not an opaque answer. C is ruled out by ADR:727-728, which expects members of the class to read a tenant link: "the tenant or grant effect derives only from the server-held single-use token, a keyed hash bound to email, tenant, school and grant." **Cost:** the sign-in and refresh answers must drop tenant id and role (see "Answer content" in section 3). Invitation preview cannot join until its answer is changed in a second amendment.

### 2. Does "no manifest reaches ENABLED" also cover practice and staging stacks? (O-2)

- **The question:** before all your owner decisions have receipts, may anything be switched ENABLED on a practice or staging stack (a throwaway copy on a developer machine), even with your signed receipt?
- **What you signed:** ADR:999-1001 (acceptance criterion AC-012): "no manifest reaches `ENABLED`, no key is treated as trusted and no production claim is made until all owner decisions at the top of this ADR have immutable decision receipts."
- **Reading A** (O-2a): yes, it covers every stack. Nothing is ENABLED anywhere until those receipts exist.
- **Reading B** (O-2b): it covers only production and pilot servers, the way TRUST-R2 scoped the key half of the same sentence. Then you may sign a receipt to enable a practice baseline.
- **In the product:** under A, production-mode sign-in is proven before launch only by automated tests with fake signed lists. Its first full run on real servers happens at launch, after your production receipt. Under B, you sign one receipt per practice run, and the whole boot-to-sign-in path is proven on a practice stack before launch. B's risk: the practice overlay runs on the same base files a real self-hosted school uses. An operator who points it at a real school's settings could end up with an ENABLED sign-in list over real accounts.
- **Built today:** the practice generator emits one `SCHOOL` cohort list and no baseline (`deploy/selfhost/practice/gen-practice-release-root.mjs:309`). The database checks only that a receipt digest is present on each switch-on step (`supabase/migrations/20261118140000_release_authority_control_plane.sql:130-133`).
- **Recommended: A (rule 2).** Neither reading contradicts another signed sentence. TRUST-R2:35-36 scoped only the key half: "the AC-012 rule that no key is treated as trusted refers to production boot policies only." A switches on nothing; B allows ENABLED lists that A forbids. **Cost:** nobody can sign in on a practice stack in production mode. The first real end-to-end sign-in in production mode happens at launch.

### 3. What is one "environment"? (from the draft's Decision 6 and O-4)

- **The question:** in "one baseline per environment", is an environment one server (one deployment target), or a named stage such as "production" that may span several servers?
- **What you signed:** OD:1108: "Option (a): a cohort-free ENABLED publication baseline per environment before any cohort is STAGED; do not build the publication-context selector (A6)."
- **Reading A:** an environment is one deployment target: one Vercel project in one Vercel environment, or one self-hosted instance. Each needs its own baseline, signed for it.
- **Reading B:** an environment is a named stage. Several servers in one stage share a single baseline.
- **Reading C:** only real stages (production, pilot, staging) count, so a practice stack is not an environment.
- **In the product:** under A, a second production server (for example a self-hosted school next to Vercel) needs its own baseline and its own receipt from you. Nothing new has to be built. Under B, one signed list would serve several servers. The system cannot do that today, and doing it would weaken the rule that a list signed for one server works on no other. Under C, practice stacks escape the order rule in question 4.
- **Built today:** the target key is `vercel:<project_id>:<environment>` or `self-hosted:<instance_id>:<environment>` (`backend/src/release-authority/release-authority.types.ts:224-228`). Selection keeps only lists whose target key equals the running server's (`backend/src/release-authority/profile-selector.helper.ts:64-68`). The database allows one serving baseline per target key (migration `20261118140000_release_authority_control_plane.sql:229-231`).
- **Recommended: A (rule 1).** B is ruled out by ADR:635: "previews and any other deployment target never match". C is ruled out by TRUST-R3:18, which calls a practice stack's values environments: "every key id, both roots and every deployment-target environment begin with `practice-`, and every target is self-hosted." **Cost:** each extra server costs one more baseline and one more receipt from you. Practice stacks are environments, so question 4 applies to them.

### 4. Must the baseline be ENABLED before a cohort is STAGED, or only admitted? (O-4)

- **The question:** before the first school's list can be STAGED on a server, must that server's baseline already be ENABLED, or is it enough that the baseline was admitted (checked, still off)?
- **What you signed:** the same OD:1108 sentence quoted in question 3 ("a cohort-free ENABLED publication baseline per environment before any cohort is STAGED").
- **Reading A** (O-4a): the baseline must be ENABLED at the moment a cohort goes from off to STAGED.
- **Reading B** (O-4b): the baseline must have been admitted before the cohort list is admitted.
- **In the product:** under A, on production the order is: baseline ENABLED, then the school's list STAGED, which matches your launch calendar. On a practice stack, given answers 2A and 3A, no cohort can be STAGED until all owner decisions have receipts. The 2026-11-27 practice run could not then be repeated as it was run. Under B, a school can be STAGED while sign-in is still off. That school's staff then cannot sign in at go-live. That outcome only denies service; it opens nothing. The practice run could continue with a baseline that is admitted but never enabled.
- **Built today:** nothing checks either order. The only baseline-related check stops a cohort list from becoming ENABLED (`backend/src/release-authority/release-authority-transition.helper.ts:80-81`). The practice generator stages a cohort with no baseline at all (`gen-practice-release-root.mjs:189`).
- **Recommended: A (rule 1).** B replaces both of the sentence's state words. It is also ruled out by ADR:579-580: "An admitted manifest begins runtime life as `DISABLED`." Admitted is therefore not ENABLED. A also matches your calendar. OD:1108 says "In production the baseline is STAGED at T0-48 h (Thu 2026-12-10; the cutover runbook moves that step from T0) and ENABLED at T0", and OD:1100 puts "the first-school cohort manifest (DISABLED to STAGED at T0+15)". **Cost:** a check has to be built at the off-to-STAGED step. Practice stacks can no longer stage a cohort until all your owner decisions have receipts. Until then they prove only boot and refusals.

### 5. May the baseline carry a fixed "portal, web" label? (O-5)

- **The question:** may the sign-in list carry the fixed label "surface PORTAL, channel web-production"? A request's label must match the list's label before the request is served.
- **What you signed:** ADR:550-553: "the exact environment and tagged profile scope selector; no publication-host or publication-channel selector field exists, because A6 is not adopted, and no caller-supplied value may select it; the `credential_channel` set below is a different dimension, is required by A7(i) and is not such a field;". ADR:664-667: "Public/pre-auth traffic is served by that cohort-free `ENABLED` `PUBLICATION` baseline, never by a publication-host or publication-channel selector: A6 is not adopted and the manifest schema gains no such field (A6 non-adoption; D10-9 option (a))."
- **Reading A** (O-5a): yes. The label already exists in every signed list. It is fixed by the operation and never taken from the request. Since a server has only one baseline, the label picks nothing.
- **Reading B** (O-5b): no. A channel label on the baseline is the forbidden "channel field".
- **In the product:** under A, portal sign-in works as soon as the rest is built. A phone app gets no version check from the baseline until a later amendment designs its label. Under B, the code that compares labels must get a new exception for the baseline. That exception has to be designed before anyone can sign in. A mistake in it could let a request with any label through.
- **Built today:** every signed list body already has the field `surface_channel: { surface: string; channel: string }` (`backend/src/release-authority/release-authority.types.ts:171`, in `ProfileManifestBody` from `:153`). Selection serves a list only when the request's label equals the list's (`backend/src/release-authority/release-authority-execution-boundary.helper.ts:157-161`). The only label installed is PORTAL/web-production for the portal cookie, and none exists for a phone token (`backend/src/release-authority/release-authority-execution-registry.helper.ts:59-64`).
- **Recommended: A (rule 2).** Neither reading contradicts a signed sentence. A adds no field: the field already exists, and OD:1224 forbids only an added one ("no publication-host or channel field is added to the manifest schema"). B needs a new mechanism, and A adds nothing. **Cost:** the version check stays out of the baseline, so a phone app gets no production-mode version policy until a second amendment.

### 6. Does "refresh" include the read that hands back the CSRF token? (O-3)

- **The question:** after a page reload the portal has lost its CSRF token. Is a separate read that hands the token back (with a new operation id) part of "refresh", so that it works before stage two?
- **What you signed:** ADR:723-725: "`PRE_PRINCIPAL` is a first-class authentication class inside `PUBLICATION` scope for exactly recovery request and complete, setup complete, invitation preview and accept, plus sign-in, refresh, revoke and version check (J-C11, D10-9)." ADR:730-732: "An operation outside that closed list is not `PRE_PRINCIPAL`, and a `PRE_PRINCIPAL` operation that accepts a caller-supplied scope identifier fails admission."
- **Reading A** (O-3a): yes. The token read is part of the refresh step. It needs its own new id, and today's status read is split in two.
- **Reading B** (O-3b): no. The token comes back only from the status read, and the status read runs after stage two.
- **In the product:** under B, people who pass stage two (the cohort's staff) sign in, refresh and sign out normally, even after a reload. Some people fail stage two: an account outside any cohort, an old (legacy) account, or the invited first-school administrator who has no school yet. After a page reload, such a person cannot sign out or refresh. Their session ends on its own at idle timeout. On a shared computer, the next person can therefore find a live session for a while. That session still cannot read any school data. Under A, everyone can sign out after a reload. The costs are two new operation ids, a change to what the portal and backend send each other, and one more operation that runs before sign-in.
- **Built today:** the portal re-reads the token "from `GET /auth/web-session/status`" (`apps/portal/src/lib/web-session/csrf-proof.ts:7`). Status requires a signed-in principal (`backend/src/auth/bff-web-session.controller.ts:101-109`). Refresh and sign-out require the token (`backend/src/auth/bff-http-policy.helper.ts:124-133`).
- **Recommended: B (rule 2).** Rule 1 does not settle it. The list names steps, not operation ids, so "refresh" could be stretched. B adds no operation before sign-in, no id and no new wire field. It also matches what is built (rule 3). **Cost:** as stated above, only for people who fail stage two. The cohort's staff are not affected.

## 3. What follows from your answers

These are not re-readings of signed text. Each "Recommendation" line is the CTO's engineering advice, labelled as such.

| Remaining decision | Outcome under the recommended answers (1A 2A 3A 4A 5A 6B) | Under other answers | Recommendation |
| --- | --- | --- | --- |
| Deployment-target key: the baseline's scope value (draft Q1) | Follows from 3A: the value is the server's target key | 3B: still a choice | Recommendation: target key. Boot already proves it; nothing new. |
| Containment: the school's list also lists sign-in, or never does (draft C-A / C-B) | Follows from 6B: status runs at stage two and depends on login (`release-catalogue.entries.ts:500`), so the school's list must list login. Keep containment and exempt exactly the sign-in ids. Dropping it also breaks OD:1108's "the cohort set contains the baseline's PUBLICATION set" | 6A: the same, since the summary read also depends on login | Recommendation: keep containment, with the check at the off-to-STAGED step (from 4A). |
| Answer content: nothing, own summary, or an opaque subject reference (draft Q2-C1 / Q2-C2 / Q2-C3) | The own summary is ruled out by 1A (ADR:728-730). Still a choice between nothing and the opaque reference | 1B: own summary also possible | Recommendation: the opaque per-account reference. The portal needs it to wipe the previous user's data when someone else signs in (`apps/portal/src/lib/web-session/bff-session-client.ts:75`). It reads "opaque" as "no school, tenant or role content". It is blocked by section 4(b). |
| What "revoke" means (draft Q2-R1) | Follows under every answer: sign out the session in hand, nothing else. Revoke by reference and self "end all" stay disabled under OD:745 ("No per-session or per-device list and no selective revoke; BP-SESSION-LIST-001 stays disabled") | same | Recommendation: as stated. Also record that with recovery deferred, a person who fails stage two has no way to end their other sessions. OD:745 offers only "by changing the password or by recovery". |
| Channel refusal order | Still a choice | same | Recommendation: refuse cookie+token as ambiguous first, as today (`backend/src/common/guards/credential-channel.guard.ts:113`, `:119-122`; ADR5:58-59 "A request carrying both the portal cookie and a Bearer token is rejected as ambiguous."). A token alone on a portal-only sign-in step gets the registered 503 before the handler (ADR:956-957). |
| MFA (second factor) | Follows from the same strict reading of the closed list as 6B: MFA is not in the list, so it runs at stage two. Under OD:644 ("no protected operation until the session is aal2") people with MFA can do no protected operation until MFA gets a catalogue entry. This only denies service | 6A: still a choice | Recommendation: defer MFA to stage two. Its catalogue entry is the first follow-up. |
| Deferrals: recovery, setup, invitation preview and accept, version check | Preview: deferred by 1A (it returns school name and role). Version check: deferred by 5A. Invitation accept: deferred (needs a kind of identity that is not designed yet). Recovery and setup: still a choice | same | Recommendation: defer recovery and setup to a second amendment, drafted next. They need their own limits (recovery start emails any address) and LB-06 review. Until then invited staff cannot set a password or accept an invitation, and nobody can recover a password, in production mode. The first school cannot onboard staff in production mode before that amendment. |
| Practice proof (draft Q4) | Follows from 2A: tests with fake signed lists only (draft Q4-C). From 3A+4A: the practice generator must stop staging a cohort until all owner decisions have receipts | 2B: still a choice (a practice receipt you sign) | Recommendation: fake-list tests only. Change the practice generator in its own lane. |

## 4. Two things nobody has decided yet

- **(a) Who creates the id of the CSRF token read.** This is needed only if you override question 6 to A. Catalogue ids are permanent: "mint a new id for a changed semantic operation" (`backend/src/release-catalogue/release-catalogue.entries.ts:13-15`). Splitting status creates two new operations. Nobody is named to choose the ids. They would have to be written into the amendment's id list before you accept it. Under the recommended 6B this does not arise.
- **(b) Who owns the key behind the per-account subject reference.** The reference is a keyed digest of the user id. Its key needs an owner, a rotation rule and custody, and no signed text has them yet. The only session key rule is ADR5:42-44, which covers encryption at rest: "Supabase refresh material is encrypted at rest with a versioned server-only key held in Vercel's secret store. Key rotation supports an overlap/read-old and write-new period, is rehearsed, and never logs token or cookie material." "Read-old" does not help here. A rotated key changes every reference, and the portal then wipes every user's local data at their next refresh. The rule must sit in the amendment text itself, so that it survives acceptance; the draft file is withdrawn at acceptance. It must also say that switching the baseline on is refused until the new answers ship. A suggestion, not a decision: you hold the key in Vercel's secret store, it never rotates during release 1, and a rotation is its own owner act.

## 5. The answer sheet

1: A. Sign-in may read only the person's own tenant link and returns no school data, because B breaks ADR:728-730 "opaque" and C breaks ADR:727-728.
2: A. Nothing is ENABLED on any stack until all owner decisions have receipts, because that switches on nothing (TRUST-R2 scoped only keys).
3: A. An environment is one deployment target and practice stacks count, because ADR:635 rules out B and TRUST-R3:18 rules out C.
4: A. The baseline must be ENABLED when a cohort goes off-to-STAGED, because ADR:579-580 says admitted is not ENABLED.
5: A. The baseline carries the existing fixed PORTAL/web-production label, because no field is added and no new mechanism is needed.
6: B. "Refresh" does not include a separate CSRF token read, and status runs at stage two, because that adds no pre-sign-in operation or id.
Deployment-target key: the server's target key [Q1-A].
Containment: keep it, exempt exactly the sign-in, refresh and logout ids, and check at off-to-STAGED that the baseline is ENABLED [C-A].
Answer content: opaque per-account reference, CSRF token and outcome [Q2-C3]. The key rule of section 4(b) goes into the amendment, and enabling is refused until it is met.
Revoke: logout of the session in hand only [Q2-R1]. Revoke by reference and self "end all" stay disabled under OD:745, and the lost other-sessions path is stated.
Channel order: cookie+token is refused as ambiguous first. A token alone on a portal-only step gets the registered 503 before the handler.
MFA: deferred to stage two; people with MFA are denied until it has a catalogue entry.
Deferred to a second amendment: recovery request and complete, setup complete, invitation preview and accept, version check.
Practice: fixture tests only [Q4-C]. The practice generator stops staging a cohort until all owner decisions have receipts.

What happens next: the single amendment text is drafted from this sheet alone, reviewed once, and then comes to you for the signed acceptance. The practice-stack receipt (TRUST-R3) is recorded as signed by you on 2026-11-28 in commit `b01ee64e02`. That commit is not in this clone's history, and this clone's copy of `ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md` still reads DRAFT.
