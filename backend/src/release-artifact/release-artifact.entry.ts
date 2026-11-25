/**
 * Build entry for the LB-06-F15 release artifact (ADR-007 section 3).
 *
 * `nest build` compiles this file to
 * `dist/release-artifact/release-artifact.entry.js`, which
 * `backend/scripts/emit-release-artifact-observation.mjs` loads through
 * `--artifact`:
 *
 *   module.exports = Promise<{
 *     controllers,      // AppModule-registered controller classes
 *     registrations,    // non-HTTP executable registrations
 *     openapi,          // the swagger:export document
 *     artifact_member,  // "backend"
 *   }>
 *
 * The export is a promise because the OpenAPI document can only be produced
 * from a Nest application; the emitter awaits a thenable artifact before it
 * measures anything. Nothing here reads an environment file, validates a
 * secret, constructs a provider, connects to a database or binds a port.
 */
import { createReleaseArtifactModule } from './release-artifact.builder';

module.exports = createReleaseArtifactModule(
  async () => import('../app.module'),
);
