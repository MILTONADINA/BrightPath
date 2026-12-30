import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { receiptStore } from '../common/provisioning-receipt.spec-helper';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';

it.each(['reserved', 'auth_dispatching'])(
  'R3 worker: stale %s scans cannot overwrite a concurrent durable creation receipt',
  async (stage) => {
    const metadata = {
      schema_version: 1,
      normalized_email: 'new@example.test',
      role: 'teacher',
      frontend_url: '',
      expected_resources: ['staff'],
      effect_fingerprint: 'effect',
      owner_token: 'owner',
      stage,
      auth_user_id: null,
      updated_at: new Date(0).toISOString(),
    };
    const receipts = receiptStore({
      id: 'attempt',
      tenant_id: 'tenant-b',
      event_type: 'account_provisioning_attempt',
      resolved: false,
      metadata,
    });
    const originalScan = receipts.findMany.getMockImplementation();
    receipts.findMany.mockImplementationOnce(async (args) => {
      if (!originalScan) throw new Error('Missing stateful scan');
      const stale = await originalScan(args);
      await receipts.updateMany({
        where: { id: 'attempt', resolved: false },
        data: {
          metadata: {
            ...metadata,
            stage: 'auth_created',
            auth_user_id: 'created-id',
            auth_creation_user_id: 'created-id',
            auth_creation_operation: 'admin.createUser',
          },
        },
      });
      return stale;
    });
    const module = await Test.createTestingModule({
      providers: [
        ProvisioningAttemptReconciliationService,
        {
          provide: PrismaService,
          useValue: { security_audit_events: receipts },
        },
        { provide: SupabaseService, useValue: {} },
        { provide: ConfigService, useValue: {} },
        { provide: RedirectAllowlistService, useValue: {} },
      ],
    }).compile();
    try {
      expect(
        await module
          .get(ProvisioningAttemptReconciliationService)
          .reconcilePending(),
      ).toEqual({ reconciled: 0, failed: 1, remaining: 1 });
      expect(receipts.current()).toMatchObject({
        resolved: false,
        metadata: {
          stage: 'auth_created',
          auth_user_id: 'created-id',
          auth_creation_user_id: 'created-id',
        },
      });
    } finally {
      await module.close();
    }
  },
);
