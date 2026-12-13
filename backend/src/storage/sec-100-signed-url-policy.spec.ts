import { NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { DocumentsManagerController } from '../content/documents-manager.controller';
import { LmsMaterialContentController } from '../lms/lms-material-content.controller';
import { TranscriptRetrievalController } from '../grades/transcript-retrieval.controller';
import { OrganizationBillingWriteController } from '../organization/organization-billing-write.controller';
import { SecurityAuditController } from '../audit/security-audit.controller';
import { ApiCohortExportLifecycleController } from '../export/api-cohort-export-lifecycle.controller';
import { OfflineController } from '../offline/offline.controller';
import { RightsCaseExportController } from '../privacy-rights/rights-case-export.controller';
import { signedDocumentUrl } from '../content/document-download.helper';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseFileObjectStoreAdapter } from '../files/supabase-file-object-store.adapter';
import { SupabaseFileReadStorage } from '../files/usage/files-read-storage.adapter';
import { READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS } from '../files/file-lifecycle-policy.helper';
import { SIGNED_URL_MAX_TTL_SECONDS } from './dto/create-signed-url.dto';

const routes = [
  [DocumentsManagerController, DocumentsManagerController.prototype.download],
  [LmsMaterialContentController, LmsMaterialContentController.prototype.read],
  [
    TranscriptRetrievalController,
    TranscriptRetrievalController.prototype.download,
  ],
  [
    OrganizationBillingWriteController,
    OrganizationBillingWriteController.prototype.downloadInvoice,
  ],
  [SecurityAuditController, SecurityAuditController.prototype.download],
  [
    ApiCohortExportLifecycleController,
    ApiCohortExportLifecycleController.prototype.content,
  ],
  [OfflineController, OfflineController.prototype.download],
  [RightsCaseExportController, RightsCaseExportController.prototype.redeem],
] as const;

async function signingProvider() {
  const sign = jest.fn().mockResolvedValue({
    data: { signedUrl: 'https://storage.test/read' },
    error: null,
  });
  const module = await Test.createTestingModule({
    providers: [
      {
        provide: SupabaseService,
        useValue: {
          getClient: () => ({
            storage: { from: () => ({ createSignedUrl: sign }) },
          }),
        },
      },
    ],
  }).compile();
  return { provider: module.get(SupabaseService), sign };
}

describe('SEC-100 / INV-STORAGE-055', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it.each(routes)(
    '%p byte read refuses outside restricted runtimes before principal or provider access',
    (controller, handler) => {
      process.env.NODE_ENV = 'test';
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
      const context = new ExecutionContextHost([], controller, handler);
      expect(() =>
        new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
      ).toThrow(NotFoundException);
      try {
        new ReleaseAdmissionGuard(new Reflector()).canActivate(context);
      } catch (error) {
        expect(error).toBeInstanceOf(NotFoundException);
        if (!(error instanceof NotFoundException)) throw error;
        expect(error.getResponse()).toMatchObject({
          code: 'RELEASE.OPERATION.DISABLED',
        });
        return;
      }
      throw new Error(
        'SEC-100: unapproved byte read was admitted outside restricted runtime',
      );
    },
  );

  it('legacy document signing grants the platform capability lifetime and attachment purpose', async () => {
    const { provider, sign } = await signingProvider();
    await signedDocumentUrl(
      provider,
      'https://storage.test/object/public/documents/tenant/a.pdf',
      'a.pdf',
    );
    expect(sign).toHaveBeenCalledWith(
      'tenant/a.pdf',
      SIGNED_URL_MAX_TTL_SECONDS,
      { download: 'a.pdf' },
    );
  });

  it('legacy file lifetime and disclosure do not exceed the platform capability lifetime', () => {
    expect(SIGNED_URL_MAX_TTL_SECONDS).toBe(300);
    expect(READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS).toBe(
      SIGNED_URL_MAX_TTL_SECONDS,
    );
  });

  it.each([3600, 604800, Number.NaN, Number.POSITIVE_INFINITY])(
    'provider adapters cannot grant an excessive or invalid lifetime: %p',
    async (ttl) => {
      const { provider, sign } = await signingProvider();
      await new SupabaseFileObjectStoreAdapter(provider).signRead(
        'private',
        'tenant/a.pdf',
        ttl,
        'a.pdf',
      );
      await new SupabaseFileReadStorage(provider).sign('tenant/a.pdf', ttl);
      for (const call of sign.mock.calls) {
        expect(call[1]).toBeGreaterThan(0);
        expect(call[1]).toBeLessThanOrEqual(SIGNED_URL_MAX_TTL_SECONDS);
        expect(call[2]).toEqual({ download: expect.anything() });
      }
      expect(sign).toHaveBeenCalledTimes(2);
    },
  );
});
