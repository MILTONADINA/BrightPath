import { Controller, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { NamedPublicationReview } from '../platform/catalogue-named-review.helper';
import { DatabasePublicationSource } from '../platform/catalogue-publication-source.helper';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import {
  PUBLICATION_REVIEW_PORT,
  PUBLICATION_SOURCE_PORT,
} from '../platform/catalogue-publication.types';
import { PlatformModule } from '../platform/platform.module';
import { PlatformAdminController } from '../platform/platform-admin.controller';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { loadFragment } from './wave-l.fragment.spec-helper';
import {
  APP_BOOT_PLACEHOLDERS,
  withPlaceholders,
} from './wave-l.globals.spec-helper';
import { controllersOf, reaches } from './wave-l.routes.spec-helper';
import { WaveLWiringModule } from './wave-l.wiring.module';
import { WebhookEventTypeCatalogueModule } from '../integrations/webhook-event-types/webhook-event-type-catalogue.module';

/** AC4. Wave l declares no HTTP route. J083 rides one route that already
 * existed; it is put to the real release guard in a restricted runtime. */
const controller = PlatformAdminController;
const handler = PlatformAdminController.prototype.getAuditLogs;

async function decide(entries: readonly CatalogueEntry[]): Promise<boolean> {
  const module = await Test.createTestingModule({
    providers: [
      Reflector,
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      { provide: RELEASE_CATALOGUE_ENTRIES_TOKEN, useValue: entries },
      {
        // Nothing is admitted; a restricted runtime never reads admission.
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        },
      },
    ],
  }).compile();
  const context = new ExecutionContextHost(
    [{ method: 'GET' }, {}],
    controller,
    handler,
  );
  context.setType('http');
  try {
    return await module.get(ReleaseOperationGuard).canActivate(context);
  } finally {
    await module.close();
  }
}

describe('wave l routes', () => {
  const nodeEnv = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env.NODE_ENV = nodeEnv;
  });
  const binding = handlerBindings(controller, handler)[0];

  it('declares no controller itself: the event-type routes come from an imported module', () => {
    expect(Reflect.getMetadata('imports', WaveLWiringModule)).toContain(
      WebhookEventTypeCatalogueModule,
    );
    for (const module of [WaveLWiringModule, ApproverGrantsModule])
      expect(Reflect.getMetadata('controllers', module) ?? []).toEqual([]);
    for (const provider of [
      CataloguePublicationService,
      NamedPublicationReview,
      DatabasePublicationSource,
    ])
      expect(Reflect.getMetadata('path', provider)).toBeUndefined();
  });

  it('refuses the existing J083 route, before and after the fragment', async () => {
    expect(binding).toBe('GET /api/v1/platform/audit-logs');
    for (const entries of [
      RELEASE_CATALOGUE_ENTRIES,
      [...RELEASE_CATALOGUE_ENTRIES, ...(loadFragment() ?? [])],
    ])
      await expect(decide(entries)).rejects.toThrow(
        'This operation is not available.',
      );
  });

  it('would let that route through if an entry for it were planted', async () => {
    const template = RELEASE_CATALOGUE_ENTRIES.find(
      (entry) =>
        entry.deny_only !== true && entry.operation_class !== 'GENERIC_SYNC',
    );
    if (!template) throw new Error('the compiled catalogue has no typed entry');
    const planted = {
      ...template,
      binding,
      catalogue_operation_id: 'planted.wave-l.audit-logs',
    };
    await expect(decide([...RELEASE_CATALOGUE_ENTRIES, planted])).resolves.toBe(
      true,
    );
  });
});

describe('wave l publication has no controller', () => {
  const PUBLICATION = new Set<unknown>([
    CataloguePublicationService,
    NamedPublicationReview,
    DatabasePublicationSource,
    PUBLICATION_REVIEW_PORT,
    PUBLICATION_SOURCE_PORT,
  ]);

  // Imported inside the test: AppModule validates its settings when loaded.
  it('only the event-type catalogue controller reaches the publication classes', async () => {
    const restore = withPlaceholders(APP_BOOT_PLACEHOLDERS);
    try {
      const { AppModule } = await import('../app.module');
      const controllers = controllersOf(AppModule);
      expect(controllers).toEqual(expect.arrayContaining([controller]));
      expect(
        controllers.filter((c) => reaches(c, PUBLICATION)).map((c) => c.name),
      ).toEqual(['WebhookEventTypeCatalogueController']);
    } finally {
      restore();
    }
  }, 120_000);

  it('no PlatformModule route names a publication or a catalogue', () => {
    const bindings = controllersOf(PlatformModule).flatMap((c) => {
      const prototype: object = c.prototype;
      return Object.getOwnPropertyNames(prototype).flatMap((name) =>
        handlerBindings(
          c,
          Object.getOwnPropertyDescriptor(prototype, name)?.value,
        ),
      );
    });
    expect(bindings).toContain('GET /api/v1/platform/audit-logs');
    expect(bindings.filter((b) => /publication|catalogue/i.test(b))).toEqual(
      [],
    );
  });

  it('would find a controller that reaches the publication through a service', () => {
    @Injectable()
    class Between {
      constructor(readonly publications: CataloguePublicationService) {}
    }
    @Controller('planted')
    class Planted {
      constructor(readonly between: Between) {}
    }
    expect(reaches(Planted, PUBLICATION)).toBe(true);
  });
});
