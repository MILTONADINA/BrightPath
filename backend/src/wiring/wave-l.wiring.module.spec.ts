import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { DatabasePublicationSource } from '../platform/catalogue-publication-source.helper';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import {
  PUBLICATION_REVIEW_PORT,
  PUBLICATION_SOURCE_PORT,
  type PublicationReviewPort,
} from '../platform/catalogue-publication.types';
import { PlatformAuditJobsService } from '../platform/platform-audit-jobs.service';
import {
  APP_GLOBALS,
  withBootPlaceholders,
} from './wave-l.globals.spec-helper';
import { WaveLWiringModule } from './wave-l.wiring.module';

/** AC2: no provider is replaced. PrismaService is the real one; compiling
 * opens no connection. */
describe('wave l aggregate module', () => {
  let restore: () => void;
  beforeAll(() => {
    restore = withBootPlaceholders();
  });
  afterAll(() => restore());

  it('compiles with its real providers and binds the publication ports', async () => {
    const module = await Test.createTestingModule({
      imports: [...APP_GLOBALS, WaveLWiringModule],
    }).compile();
    const context = ContextIdFactory.create();
    module.registerRequestByContextId({ user: {} }, context);
    const options = { strict: false };

    await expect(
      module.resolve(CataloguePublicationService, context, options),
    ).resolves.toBeInstanceOf(CataloguePublicationService);
    await expect(
      module.resolve(NamedApproverService, context, options),
    ).resolves.toBeInstanceOf(NamedApproverService);
    expect(module.get(PUBLICATION_SOURCE_PORT, options)).toBeInstanceOf(
      DatabasePublicationSource,
    );
    const review = await module.resolve<PublicationReviewPort>(
      PUBLICATION_REVIEW_PORT,
      context,
      options,
    );
    expect(review.constructor.name).toBe('NamedPublicationReview');
    // J083: the provider-owned audit adapter stays reachable through its service.
    expect(module.get(PlatformAuditJobsService, options)).toBeDefined();
    await module.close();
  });
});
