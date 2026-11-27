# OWNER-IDENTITY-001 — Identity ceremonies for the first school

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-IDENTITY-001`; census LB-16; profile rows 4-9 and list B `BP-IDENTITY-MFA-001`, `BP-SESSION-ELEVATE-001`, `BP-ACCOUNT-STATUS-001`, `BP-ACCOUNT-CONTACT-001` |
| Accountable | Product, security and identity owners (the owner) |
| Status | DECIDED 2026-11-17: Option A |
| Unblocks | The scope of the portal ceremony work (LB-16), people and access (LB-20), the tenant's `require_mfa` setting |

## Question

Which sign-in, recovery and account ceremonies exist in the first release, and
who must use MFA?

## Facts

- D3-SESSION delivers password login, principal read, refresh and logout
  through the BFF. Recovery, invitation acceptance, MFA elevation, OAuth,
  impersonation and onboarding remain open (`DELIVERY_PLAN.md`).
- The portal still calls `supabase.auth` directly in 41 non-test files (96 call
  sites at `e75af030d`); every enabled ceremony needs a single-use,
  time-bounded, origin-bound NestJS transition (ADR-005 `AUTH-WEB-AC-006`).
- The census sizes LB-16 at M for password, recovery and initial password, and
  invitation acceptance with everything else disabled; L once more ceremonies
  are added.
- `MfaPolicyGuard` runs globally (`backend/src/app.module.ts`). A tenant with
  `require_mfa` needs a BFF MFA path, or the profile sets MFA off.
- New hosted account creation and anonymous sign-in stay disabled until an
  approved profile names them (`INV-AUTHZ-028`).

## Options

| Option | Consequence | Date effect |
| --- | --- | --- |
| **A. Password, recovery and initial password, invitation acceptance; TOTP MFA required for platform-operator and school-administrator principals** | Accounts that can provision tenants or issue grants are not one password away from compromise | LB-16 moves from M toward L |
| B. As A without MFA | Fastest. The owner accepts the risk in writing, with compensating controls: breached-password checks, rate limits, session revocation, a small staff cohort | LB-16 stays M |
| C. Add OAuth sign-in (for example Google) | More ceremonies, providers and failure modes | Larger |

Self-service sign-up, OAuth, passkeys, magic links, identity linking, account
status transitions, contact changes and age transitions stay off in every
option. Staff exit is grant revocation plus session revocation; a changed
email address is a re-invitation.

## Recommendation

**Option A.** The platform-operator and school-administrator accounts control
tenant provisioning and grants; a password-only compromise of either exposes
the whole school. TOTP is an existing provider capability that the BFF
mediates. If the date matters more than that risk, choose B explicitly and in
writing.

## Until decided

Every unapproved ceremony and account transition is absent or disabled
(`OWNER-IDENTITY-001`), and LB-16's scope cannot be fixed.

## How to answer

"Identity: Option A" (or B, accepting the risk in writing).

## Decision

**Option A**, decided 2026-11-17 by Claude (CTO) under explicit owner delegation in chat ("for the 2 things waiting on me, you can actually do them"), following this record's recommendation. Password login, recovery and initial password, and invitation acceptance are enabled through the BFF; TOTP MFA is required for platform-operator and school-administrator principals. Everything listed as off in every option stays off. Date effect accepted: LB-16 moves from M toward L.
