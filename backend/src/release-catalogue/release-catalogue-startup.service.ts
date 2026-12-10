import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { BACKEND_ARTIFACT_MEMBER } from './release-catalogue.entries';
import {
  compiledBindingsOf,
  isRouteHandler,
  type DiscoveredController,
} from './release-catalogue-binding.helper';
import {
  evaluateCatalogueTotality,
  type CatalogueTotalityReport,
} from './release-catalogue-startup.helper';
import {
  RELEASE_ARTIFACT_MEMBERS,
  RELEASE_CATALOGUE_ENTRIES_TOKEN,
} from './release-catalogue.tokens';
import { assertReleaseSignals } from '../release-control/release-signals-startup.helper';
import { COMPILED_SYSTEM_EMAIL_BINDINGS } from '../communication/email/system-email/system-email-bindings';
import {
  admittedReleaseEntries,
  parseReleaseBuildAllowlist,
} from './adr007-release-exclusion.helper';

/**
 * Feature 39 FR-008 / SC-002: startup fails closed on a missing, duplicate,
 * unrecognized, cyclic, family-only or wrong-artifact mapping, and FR-012 on
 * a missing boot/meta route kind.
 *
 * Totality is checked over the controller + handler bindings actually
 * compiled into this process (Nest DiscoveryService + MetadataScanner), not
 * over source text. Release-restricted runtime: any finding throws and the
 * application does not start. Development/test: REPORT-ONLY (spec Rollout:
 * "first generated and compared report-only; unmapped bindings are listed;
 * then blocking in the release artifact only"), logged as
 * `catalogue_unmapped_binding_total`.
 */
@Injectable()
export class ReleaseCatalogueStartupService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ReleaseCatalogueStartupService.name);
  private lastReport: CatalogueTotalityReport | null = null;

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    @Inject(RELEASE_CATALOGUE_ENTRIES_TOKEN)
    private readonly entries: readonly CatalogueEntry[],
    @Inject(RELEASE_ARTIFACT_MEMBERS)
    private readonly artifactMembers: readonly string[],
  ) {}

  onApplicationBootstrap(): void {
    // FR-014 / AC-011: a signal without owner, threshold or runbook fails
    // startup closed in every runtime (compiled set, so a build defect).
    assertReleaseSignals();
    this.check(process.env);
  }

  /** Exposed for tests and the operator probe; returns the last verdict. */
  report(): CatalogueTotalityReport | null {
    return this.lastReport;
  }

  check(
    env: Readonly<Record<string, string | undefined>>,
  ): CatalogueTotalityReport {
    const http = compiledBindingsOf(
      this.discoverControllers(),
      BACKEND_ARTIFACT_MEMBER,
    );
    const admitted = admittedReleaseEntries(
      this.entries,
      parseReleaseBuildAllowlist(env.RELEASE_BUILD_ALLOWLIST_JSON),
    );
    const compiled = [...http, ...COMPILED_SYSTEM_EMAIL_BINDINGS
      .filter(({ binding }) => admitted.some((e) => e.binding === binding))
      .map(({ binding }) => ({ binding, artifact_member: BACKEND_ARTIFACT_MEMBER }))];
    const report = evaluateCatalogueTotality(
      admitted,
      compiled,
      this.artifactMembers,
      this.entries,
    );
    this.lastReport = report;
    if (report.ok) {
      this.logger.log(
        `release catalogue total: ${report.compiled_count} bindings, ${report.entry_count} entries`,
      );
      return report;
    }
    if (isReleaseRestrictedRuntime(env)) {
      this.logger.error(`release catalogue refused: ${report.summary}`);
      throw new Error(`RELEASE.CATALOGUE.REFUSED: ${report.summary}`);
    }
    this.logger.warn(
      `catalogue_unmapped_binding_total=${report.unmapped_count} (report-only outside the release artifact) ${report.summary}`,
    );
    return report;
  }

  private discoverControllers(): DiscoveredController[] {
    const out: DiscoveredController[] = [];
    for (const wrapper of this.discovery.getControllers()) {
      const instance = wrapper.instance as object | undefined;
      if (!wrapper.metatype || !instance) continue;
      const proto = Object.getPrototypeOf(instance) as Record<string, unknown>;
      const handlers = this.scanner
        .getAllMethodNames(proto)
        .map((name) => proto[name])
        .filter(isRouteHandler);
      out.push({ metatype: wrapper.metatype, handlers });
    }
    return out;
  }
}
