import { declareConductJourneys } from './full-school-ops-b-conduct';
import { declareLibraryJourneys } from './full-school-ops-b-library';
import { declareTransportJourneys } from './full-school-ops-b-transport';
import { declareAssetJourneys } from './full-school-ops-b-assets';
import { declareIctJourneys } from './full-school-ops-b-ict';

/**
 * FULL-SCHOOL browser journeys, part B (P7 #48): conduct, library, transport, assets and stock,
 * and ICT support. Real UI actions through the BFF as the seeded school administrator
 * (`seededAdminPage`); the screen's own answer is asserted and, for writes, read back.
 *
 * One spec file is one worker and one administrator sign-in (the sign-in budget is 5 per
 * identifier per 900 s, FR-002/FR-006), so every area is declared from this file. The opt-in
 * gate is list-a-gate.ts (E2E_LIST_A_JOURNEYS=true, a loopback APP_URL, the seeded administrator's
 * credentials); the seeded, non-secret values are full-school-ops-b-gate.ts
 * (OPS_B_FIXTURE_KEYS). harness.check.ts counts only list-a-*.spec.ts toward that budget, so
 * this file is a fourth administrator sign-in on a full run that it does not count.
 *
 * SEED NEEDS (none is written by deploy/selfhost/seed/e2e-principals.mjs today; each is a
 * name or id in the administrator's own school, listed in OPS_B_FIXTURE_KEYS):
 *   conduct    a case with an active protective measure and an allegation, and one non-final
 *              hearing of it with no receipts whose hearing day is today or later, fresh per run
 *   library    an available copy (identifier fresh per run), a borrower reference, a title
 *   transport  a route with a draft that has stops, a trip with a free seat, one learner with
 *              guardian transport consent on record and one without
 *   assets     an available asset with a custody version, a staff recipient, a stock item and a
 *              counted quantity that differs from its ledger on-hand
 *   ICT        none; the journey asserts the profile keeps the rows disabled
 *
 * Which seeded role the administrator holds for these routes (conduct purpose grants, library
 * desk, transport officer, asset and stock capabilities) is an open question for the seed: a
 * route the administrator may not open fails expectAuthenticatedView, never passes silently.
 *
 * Principal: the school administrator is `seededAdminPage`, seed.sh's role-holding administrator (SYNTH_ADMIN_*
 * read from the gitignored local accounts file by auth.fixture.ts; auth-principals.ts `seededAdmin`). It is never
 * E2E_ADMIN_*: the runner exports those as the invited step-up administrator, which holds a role GRANT but no
 * user_roles row, so the portal's role-label route allowlist refuses it before the screen a journey proves, and a
 * denial observed with it would prove nothing about the feature boundary.
 */
declareConductJourneys();
declareLibraryJourneys();
declareTransportJourneys();
declareAssetJourneys();
declareIctJourneys();
