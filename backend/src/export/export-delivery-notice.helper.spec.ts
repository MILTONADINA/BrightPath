import {
  buildDeliveryNotice,
  buildPhysicalIssueReceipt,
  DIRECT_CAPABILITY_MAX_TTL_SECONDS,
  MINIMUM_NOTICE_TEXT,
} from './export-delivery-notice.helper';

/**
 * FR-016 (BPB-API-COHORT-EXPORT, BP-EXPORT-RETRIEVE-001): digital delivery
 * carries only a minimum notice and an exact purpose-bound capability; a
 * physical issue retains a custody receipt.
 */

const ISSUED = new Date('2026-11-10T09:00:00.000Z');
const IN_ONE_HOUR = new Date('2026-11-10T10:00:00.000Z');

const base = {
  purpose: 'ADMINISTRATIVE_REPORT',
  recipientId: 'rec-1',
  recipientConfirmed: true,
  capabilityId: 'cap-1',
  issuedAt: ISSUED,
  expiresAt: IN_ONE_HOUR,
  minimumNotice: MINIMUM_NOTICE_TEXT,
};

describe('FR-016 minimum-notice delivery', () => {
  it('FR-016 the digital notice carries only the minimum notice and one purpose-bound capability', () => {
    const notice = buildDeliveryNotice(base);
    expect(notice.minimumNotice).toBe(MINIMUM_NOTICE_TEXT);
    expect(notice.capability).toEqual({
      id: 'cap-1',
      purpose: 'ADMINISTRATIVE_REPORT',
      recipientId: 'rec-1',
      expiresAt: IN_ONE_HOUR.toISOString(),
      singlePurpose: true,
    });
    // Exactly the allowlisted keys: no artifact digest, filename, storage path or contact detail.
    expect(Object.keys(notice).sort()).toEqual([
      'acceptedExpiryStatement',
      'capability',
      'minimumNotice',
    ]);
    expect(Object.keys(notice.capability).sort()).toEqual([
      'expiresAt',
      'id',
      'purpose',
      'recipientId',
      'singlePurpose',
    ]);
  });

  it('FR-016 the accepted-expiry statement says the link is bounded and that recall is not claimed', () => {
    const notice = buildDeliveryNotice(base);
    expect(notice.acceptedExpiryStatement).toContain(
      `works only until ${IN_ONE_HOUR.toISOString()}`,
    );
    expect(notice.acceptedExpiryStatement).toContain('cannot be recalled');
  });

  it('FR-016 refuses delivery to an unconfirmed recipient', () => {
    expect(() =>
      buildDeliveryNotice({ ...base, recipientConfirmed: false }),
    ).toThrow('Delivery requires a confirmed recipient');
  });

  it('FR-016 refuses a standing capability beyond the accepted lifetime bound', () => {
    const tooLong = new Date(
      ISSUED.getTime() + (DIRECT_CAPABILITY_MAX_TTL_SECONDS + 1) * 1000,
    );
    expect(() => buildDeliveryNotice({ ...base, expiresAt: tooLong })).toThrow(
      'Capability lifetime is outside the accepted bound',
    );
    expect(() => buildDeliveryNotice({ ...base, expiresAt: ISSUED })).toThrow(
      'Capability lifetime is outside the accepted bound',
    );
  });

  it('FR-016 a physical issue is refused while disabled and retains recipient and custody when enabled', () => {
    const input = {
      enabled: false,
      recipientId: 'rec-1',
      recipientConfirmed: true,
      issuedBy: 'staff-1',
      issuedAt: ISSUED,
    };
    expect(() => buildPhysicalIssueReceipt(input)).toThrow(
      'Physical issue is not enabled in this profile',
    );
    expect(buildPhysicalIssueReceipt({ ...input, enabled: true })).toEqual({
      recipientId: 'rec-1',
      issuedBy: 'staff-1',
      issuedAt: ISSUED.toISOString(),
      custody: 'HANDED_OVER',
    });
  });

  it('FR-016 a physical issue without an issuer or a confirmed recipient leaves no custody receipt', () => {
    expect(() =>
      buildPhysicalIssueReceipt({
        enabled: true,
        recipientId: 'rec-1',
        recipientConfirmed: true,
        issuedBy: '',
        issuedAt: ISSUED,
      }),
    ).toThrow('Physical issue requires a confirmed recipient and an issuer');
  });
});
