/**
 * LB-06-F15 / RELEASE-AUTH-AC-001 build half.
 *
 * Assemble the module `emit-release-artifact-observation.mjs` measures from the
 * BUILT backend: the controller classes the compiled module graph registers,
 * the non-HTTP executable registrations it declares, and the OpenAPI document
 * `swagger:export` would publish. Nest is created in preview mode, so no
 * provider is constructed, no database or provider client is contacted and no
 * listener is bound; the only work is reading decorator metadata through the
 * real module graph.
 */
import { NestFactory } from '@nestjs/core';
import type { INestApplication, Type } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import type { ExecutableRegistration } from '../release-catalogue/adr007-executable-registration.helper';
import { GLOBAL_ROUTE_PREFIX } from '../release-catalogue/release-catalogue-binding.helper';
import {
  discoverExecutableRegistrations,
  neutralizeEnvValidation,
  readModuleGraph,
  type ApplicationClass,
} from './release-artifact-graph';
import { buildReleaseOpenApiDocument } from './release-artifact-openapi';
import { COMPILED_SYSTEM_EMAIL_BINDINGS } from '../communication/email/system-email/system-email-bindings';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { admittedReleaseEntries, parseReleaseBuildAllowlist } from '../release-catalogue/adr007-release-exclusion.helper';

/** The only artifact member this backend build can bind (ADR-007-A2). */
export const RELEASE_ARTIFACT_MEMBER = 'backend';

/** The contract `emit-release-artifact-observation.mjs` consumes. */
export interface ReleaseArtifactModule {
  readonly controllers: readonly ApplicationClass[];
  readonly registrations: readonly ExecutableRegistration[];
  readonly openapi: OpenAPIObject;
  readonly artifact_member: string;
}

/** What the entry's dynamic import of `app.module` resolves to. */
export interface ReleaseApplicationNamespace {
  readonly AppModule: Type<unknown>;
}

async function previewApplication(
  AppModule: Type<unknown>,
): Promise<INestApplication> {
  const app: INestApplication = await NestFactory.create(AppModule, {
    preview: true,
    logger: false,
  });
  // `configureApp()` sets the same prefix before swagger:export builds the
  // document; without it every measured path would lose `/api/v1`.
  app.setGlobalPrefix(GLOBAL_ROUTE_PREFIX);
  return app;
}

/**
 * Build the artifact from the compiled graph. `loadApplicationModule` is
 * resolved lazily, after `@nestjs/config` is neutralised, so loading
 * `app.module` cannot read an environment file or validate secrets.
 */
export async function createReleaseArtifactModule(
  loadApplicationModule: () => Promise<ReleaseApplicationNamespace>,
): Promise<ReleaseArtifactModule> {
  neutralizeEnvValidation();
  const { AppModule } = await loadApplicationModule();
  const graph = readModuleGraph(AppModule);
  const app = await previewApplication(AppModule);
  const openapi = buildReleaseOpenApiDocument(app);
  const admitted = admittedReleaseEntries(RELEASE_CATALOGUE_ENTRIES,
    parseReleaseBuildAllowlist(process.env.RELEASE_BUILD_ALLOWLIST_JSON));
  const children: ExecutableRegistration[] = COMPILED_SYSTEM_EMAIL_BINDINGS
    .filter(({ binding }) => admitted.some((e) => e.binding === binding))
    .map(({ handler }) => ({ kind: 'child', name: handler.name, method: handler.name,
      target: { [handler.name]: handler } }));
  return {
    controllers: graph.controllers,
    registrations: [...discoverExecutableRegistrations(graph.providers), ...children],
    openapi,
    artifact_member: RELEASE_ARTIFACT_MEMBER,
  };
}
