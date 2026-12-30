# b1229 cloud build: signup-tables-finish

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-signup-journey-finish` (7bf082d3b6); merge the current `origin/dev` last. Deliver ONE new branch
> `feature/cloud-b1229-b3-signup-tables-finish`; push only that branch; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Close the table review of the sign-up journey. All rulings PROVISIONAL (CTO). Spec text and failing tests first for every change. None of these migrations
is on origin/dev: edit them in place. No allowlist or baseline entry: the reviewed entries are added at the join. Repository is public: in commits and the
report name each item by number and file only.

1. self_signup_registrations (auth/self-signup/signup.store.ts, signup-registration.helper.ts, signup-provider.helper.ts, signup.contract.ts).
   When a row is expired or its tries are used up AND the account was never confirmed, a new registration reclaims that exact row in ONE transaction:
   keep id and subject_id; set state='creating', policy_version, creation_digest, expires_at, attempts=0 from the new request; clear challenge_id,
   code_digest, code_expires_at, issued_at; new code and challenge; the password of that exact unconfirmed provider account is replaced by the new one
   (only while the provider says unconfirmed); the old code, challenge and any pre-school session of it are dead. Predicate shape:
   `email = $1 AND state <> 'confirmed' AND (expires_at <= clock_timestamp() OR tries used up)`. A pending unexpired row is not touched and the answer is
   the same "accepted" in every case. A confirmed account is never touched. Also continue for state 'pending' with a matching creation digest (cooldown and
   budgets still apply). Add a resend route for the holder of the challenge, throttled per address and per network. Tests: a first registrant's code
   lapses, a second registrant of the same address registers and confirms with their own password, and the first password does not work.
2. The password-derived digest is erased on confirmation and on reclaim (`creation_digest = NULL` in complete()). Email and digest of a row expired for
   30 days are erased (needs a narrow grant or definer function; no broad DELETE). Change the "no destructive cleanup" comments (20261223221300 header,
   signup-registration.helper.ts) with the spec first.
3. signup_safeguard_audit (20261223221500): pre-school actions only:
   `action text NOT NULL CHECK (action IN ('signup.confirmed','signup.continuation_issued','signup.delivery_unavailable','signup.continuation_consumed','signup.unconfirmed_expired','signup.confirmed_expired'))`;
   drop the `details` column (and its entry at json-boundary.helper.ts:145-153 and in signup-schema.spec-helper.sql). School events go to the tenant
   audit: remove `signup.school_bound` in signup-progress.service.ts attachSchool (school-signup-grant.helper.ts already audits there); replace
   `signup.trial_reserved` in signup-trial.service.ts claimInTransaction with a tenant audit on the same connection, written from
   signup-safeguards.composition.ts schoolOpened; remove the write in allowSecondTrial (the trial_decisions row keeps actor, reason, time).
4. school_signup_operator_decisions: the one-school limit is lifted only by an operator with a live platform-operator grant and fresh step-up, never
   from a support session. No writer exists: put these checks on the reader and any writer you add, and say how the stored email is erased.
5. Spec section with the persistence contract (what the table holds, writers, readers, personal data, retention, why no tenant_id) for each of:
   self_signup_policies (versioned platform limits; migration-seeded; no personal data), self_signup_budgets (keyed HMAC of address IPv6 /64, mailbox,
   global; signup.store.ts charge()), self_signup_registrations (raw email, provider subject id, digests; signup.store.ts reserve/issue/claim/complete),
   school_signup_policy_versions (published by reviewed migration only; read in tenant provisioning), school_signup_operator_decisions (email, two person
   ids, reason; append-only), signup_pre_school_sessions (HMAC of the session handle; signup-pre-school.store.ts), signup_safeguard_budgets (keyed HMAC
   of address, mailbox, device; signup-budgets.service.ts reserve()), signup_safeguard_audit (after point 3).
   signup_safeguard_registrations has a NULLABLE tenant_id: split into a pre-school table and a school table, or make it non-null.
   signup_safeguard_policies, _reservations, _continuations, _trial_decisions have no tenant_id: change nothing for review's sake; list each in the
   report with its columns, writers and readers for the next table review.
   LOW, if cheap: safeguard budgets keyed on the IPv6 /64 (signup-safeguards.composition.ts reserve); format CHECK on identity_digest.

Checks: the type check, the specs of the files you change, `node scripts/check-domain-persistence-contract.mjs`, `node scripts/check-migration-rls.mjs`
(the only findings allowed for the tables above are the ones waiting for a reviewed entry; list them), the migration order check, the whole
`backend/src/release-catalogue` folder and `backend/src/release-authority/production-mode-admission-census.spec.ts`; every new operation id has at least
three segments. NEVER regenerate the Dart client. Every query keeps its predicates and every route its guards; no `as any`; no gate, baseline, workflow,
register or protected file edit; never read .env or settings files. Services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-signup-tables-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.
