/**
 * PPR-AC8: every mounted platform payment route has one exact DISABLED entry,
 * the shared catalogue carries a literal copy, and the requirement cited is
 * one no release list admits.
 */
import 'reflect-metadata';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import {
  authenticationClassFindings,
  PRE_PRINCIPAL_OPERATION_IDS,
} from '../../common/release-operation-authentication-class.helper';
import {
  validateCatalogue,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { PlatformPaymentBillController } from '../../platform-payment-api/platform-payment-bill.controller';
import { PlatformPaymentExitController } from '../../platform-payment-api/platform-payment-exit.controller';
import { PlatformPaymentCallbackController } from '../../platform-payment-api/platform-payment-callback.controller';
import { PlatformPaymentReviewController } from '../../platform-payment-api/platform-payment-review.controller';
import { PlatformPaymentController } from '../../platform-payment-api/platform-payment.controller';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import {
  PLATFORM_PAYMENT_CATALOGUE_ENTRIES,
  PLATFORM_PAYMENT_REQUIREMENT,
} from './platform-payments.entries';

const entries = PLATFORM_PAYMENT_CATALOGUE_ENTRIES;
const OWN_IDS = [
  'BP-PLATFORM-BILL-LIST-001',
  'BP-PLATFORM-QUOTE-PUBLISH-001',
  'BP-PLATFORM-HELD-DRAFT-001',
  'BP-PLATFORM-HELD-APPROVE-001',
  'BP-PLATFORM-HELD-RETURN-001',
];
const mounted = discoverReleaseControllers([
  PlatformPaymentCallbackController,
  PlatformPaymentController,
  PlatformPaymentReviewController,
  PlatformPaymentBillController,
  PlatformPaymentExitController,
])
  .flatMap((controller) =>
    controller.handlers.flatMap((handler) =>
      handlerBindings(controller.metatype, handler),
    ),
  )
  .sort();

describe('platform payment release-catalogue entries', () => {
  it('holds exactly one entry for each mounted route', () => {
    expect(mounted).toEqual([
      'GET /api/v1/platform-payment-bills',
      'GET /api/v1/platform-payments/:paymentId',
      'GET /api/v1/platform-payments/:paymentId/card-checkout',
      'GET /api/v1/platform/payments/review',
      'POST /api/v1/platform-payment-bills/:invoiceId/schools/:schoolId/quote',
      'POST /api/v1/platform-payments/:paymentId/start',
      'POST /api/v1/platform-payments/callbacks/mpesa',
      'POST /api/v1/platform-payments/callbacks/stripe',
      'POST /api/v1/platform/payments/:paymentId/held-exits',
      'POST /api/v1/platform/payments/held-exits/:exitId/approval',
      'POST /api/v1/platform/payments/held-exits/:exitId/return',
    ]);
    expect(entries.map((entry) => entry.binding).sort()).toEqual(mounted);
  });

  it('passes the entry, authentication-class and dependency rules', () => {
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
    const verdict = validateCatalogue(
      entries,
      mounted.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
  });

  it('cites a requirement that list A does not admit, with no boot bypass', () => {
    const listA = new Set<string>(LIST_A_OPERATION_IDS);
    expect(PLATFORM_PAYMENT_REQUIREMENT).toBe(
      'BP-PLATFORM-PAYMENT-COLLECT-001',
    );
    expect(listA.has(PLATFORM_PAYMENT_REQUIREMENT)).toBe(false);
    const own = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
      entry.catalogue_operation_id.startsWith('platform.payment.'),
    );
    expect(own).toHaveLength(11);
    expect(
      own
        .map((entry) => entry.requirement_id)
        .filter((id) => id !== PLATFORM_PAYMENT_REQUIREMENT),
    ).toEqual(OWN_IDS);
    for (const entry of own) {
      expect(listA.has(entry.requirement_id)).toBe(false);
      expect(entry.control_plane).toBeUndefined();
      expect(entry.scheduled_control_plane).toBeUndefined();
      expect(entry.boot_rule === 'PROVIDER_AUTHENTICATED').toBe(
        entry.operation_class === 'PROVIDER_CALLBACK',
      );
      expect(PRE_PRINCIPAL_OPERATION_IDS).not.toContain(
        entry.catalogue_operation_id,
      );
    }
  });

  it('is copied literally into the shared catalogue', () => {
    expect(entries).toHaveLength(11);
    for (const entry of entries)
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (candidate) =>
            candidate.catalogue_operation_id === entry.catalogue_operation_id ||
            candidate.binding === entry.binding,
        ),
      ).toEqual([entry]);
  });

  it('leaves every route unadmitted', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    expect(mounted).toHaveLength(11);
    for (const binding of mounted)
      expect([
        binding,
        decideCatalogueGate({ binding, index, admitted: new Set() }),
      ]).toEqual([
        binding,
        expect.objectContaining({
          allow: false,
          code: 'RELEASE.OPERATION.DISABLED',
          // Operator rows are deny-only and answer as unlisted.
          reason: binding.includes('/platform/payments/')
            ? 'UNLISTED_BINDING'
            : 'NOT_ADMITTED',
        }),
      ]);
  });
});
