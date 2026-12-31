# b1229: list-A journey on product-made accounts (P1-8, P1-13, P7-48)

Written before the code. Evidence only; it approves nothing.

The item texts live in the roadmap, which is not in this repository. The acceptance
criteria below come from the brief `lead-b1229-b3-journeys-accounts.md`.

## Accounts

No `user_roles` row and no seeded grant. Each account is made by the product:

| Account | Made by |
| --- | --- |
| Platform operator | `bootstrapFirstPlatformOperator` (the function the bootstrap CLI calls) |
| School administrator | platform administrator invitation, then `POST /auth/web-session/setup/complete` |
| Teacher | `POST /identity/invitations` by that administrator, then `setup/complete` |

## Journey (run on PostgreSQL in memory, no guard overridden)

Every step is a real HTTP route except the operator's invitation, which calls the product
helper `issuePlatformAdministratorInvitation` (its route is covered by
`backend/src/identity/identity-invitation-accept.route.b1229.spec.ts`).

1. JA-1: both accounts are made as above and hold `access_grants` rows only.
2. JA-2: the administrator signs in (BP-SESSION-CREATE-001), enrols a second factor, is
   refused an invitation without step-up, steps up, and invites the teacher.
3. JA-3: the administrator reads the people list (`GET /access/role-grants/candidates`) and
   filters the grants by the chosen person (`GET /access/role-grants?principalId=`).
4. JA-4: the administrator grants and then revokes a school role
   (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001).
5. JA-5: BP-SESSION-REVOKE-001 for the named person. The run shows it is refused (404) for a
   product-made account: finding F1 in the report. PROVISIONAL, left refused.
6. JA-6 (refuse): after their own step-up the teacher gets an empty people list and an empty
   grant list, and a grant issue is refused.

## Screens

- AC-7: "School access grants" filters by a person chosen from the server's people list;
  no person id is typed. A list that cannot be read says so and offers a retry.
- AC-8: "Financial corrections" chooses the source payment from the recorded payments
  (`GET finance/ledger-reports/settlements`); no settlement id is typed.

Both screens are already on the menu (`/admin/role-grants`, `/finance/adjustments/corrections`).

## Not covered here

The browser (Playwright) journeys need Docker. See the report's `missing`.
