/** Entries the sidebar and route guard bind beside the reviewed list A table. */
// J111: keep the staging-only grant out of the release vocabulary. Both the
// menu and the route still check portalRouteInBuild and a fresh projection.
export const SURFACE_ONLY_BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  '/platform-admin/feature-catalogue': 'platform.feature_catalogue.list',
  // b0101: the payment list (GET /finance/payments) admits the named school
  // grant finance.report.view, which its release requirement publishes.
  '/finance/payments': 'finance.report.view',
  // Feature 30 AS-GL4: the screen reads and creates under the
  // BP-ACADEMIC-LEVEL-001 school grant. Appended last: no grant home moves.
  '/admin/grade-levels': 'BP-ACADEMIC-LEVEL-001',
  // P5-44: the school capability each screen's read or write asks. The owner
  // creates institutions; see NAV_ALSO_ADMITS.
  '/organization/institutions': 'institution_model.policy_version.read',
  '/settings/country': 'settings.country_profile.select',
  '/settings/locale': 'settings.labels.manage',
  '/platform-admin/country-profiles': 'platform.country_profile.publish',
});
