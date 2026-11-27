import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import {
  EMERGENCY_AFTER_ACTION_REQUIRED,
  EMERGENCY_STEP_LIMIT,
  EMERGENCY_TEMPLATE_CLAIM_UNBACKED,
  EMERGENCY_TEMPLATE_NOT_APPROVED,
  EMERGENCY_CONCURRENT_STEP,
  MAX_EMERGENCY_STEPS,
  ALLOWED_FROM,
  EMERGENCY_STEP_NOT_ALLOWED,
  NO_INCIDENT_EVIDENCE,
  APPROVED_EMERGENCY_TEMPLATES,
  emergencyTransitionViolation,
  templateClaimViolation,
} from './comm-emergency-rules.helper';
import { initiateEmergencyIncident } from './comm-emergency-step.helper';

const stepRow = (seq: number, kind: string) =>
  ({
    id: `s${seq}`,
    incident_id: 'i',
    seq,
    kind,
    actor_id: 'a',
    recipient_ids: [],
    ack_source: null,
    created_at: new Date(),
  }) as never;

describe('emergency rules uncovered branches', () => {
  it('refuses a step past the bounded step count', () => {
    const steps = Array.from({ length: MAX_EMERGENCY_STEPS }, (_, i) =>
      stepRow(i + 1, 'INITIATE'),
    );
    expect(
      emergencyTransitionViolation(
        { kind: 'CANCEL', actorId: 'a', initiatedBy: 'b', reason: 'r' },
        steps,
      ),
    ).toEqual({ code: EMERGENCY_STEP_LIMIT, status: 'conflict' });
  });

  it('refuses CLOSE without an after-action reference and allows it with one', () => {
    const steps = [stepRow(1, 'INITIATE'), stepRow(2, 'CANCEL')];
    expect(
      emergencyTransitionViolation(
        { kind: 'CLOSE', actorId: 'a', initiatedBy: 'b', afterActionRef: '  ' },
        steps,
      ),
    ).toEqual({
      code: EMERGENCY_AFTER_ACTION_REQUIRED,
      status: 'unprocessable',
    });
    expect(
      emergencyTransitionViolation(
        {
          kind: 'CLOSE',
          actorId: 'a',
          initiatedBy: 'b',
          afterActionRef: 'aar-1',
        },
        steps,
      ),
    ).toBeNull();
  });

  it('refuses an unknown claim even when no evidence is required', () => {
    expect(
      templateClaimViolation(null, ['made_up_claim'], NO_INCIDENT_EVIDENCE),
    ).toEqual({
      code: EMERGENCY_TEMPLATE_CLAIM_UNBACKED,
      status: 'unprocessable',
    });
  });

  it('refuses a template that is not school-approved, and accepts none given', () => {
    expect(APPROVED_EMERGENCY_TEMPLATES).toHaveLength(0);
    expect(
      templateClaimViolation('weather_notice', [], NO_INCIDENT_EVIDENCE),
    ).toEqual({
      code: EMERGENCY_TEMPLATE_NOT_APPROVED,
      status: 'unprocessable',
    });
    expect(templateClaimViolation(null, [], NO_INCIDENT_EVIDENCE)).toBeNull();
  });
});

describe('emergency rules defensive default', () => {
  it('refuses a step kind the switch does not know', () => {
    const original = ALLOWED_FROM.INITIATE;
    (ALLOWED_FROM as Record<string, readonly string[]>).INITIATE = [
      'initiated',
    ];
    try {
      expect(
        emergencyTransitionViolation(
          { kind: 'INITIATE', actorId: 'a', initiatedBy: 'b' },
          [],
        ),
      ).toEqual({ code: EMERGENCY_STEP_NOT_ALLOWED, status: 'conflict' });
    } finally {
      (ALLOWED_FROM as Record<string, readonly string[]>).INITIATE =
        original as never;
    }
  });
});

describe('emergency step race handling', () => {
  const scope = {
    tenantId: 't1',
    organizationId: 'o1',
    actorId: 'u1',
    intentId: 'i1',
  };
  const req = {
    authorityRef: 'auth',
    purposeCode: 'p',
    templateKey: null,
    claims: [],
    capability: 'x',
  } as never;

  it('maps a unique violation to a concurrent-step conflict', async () => {
    const err = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const prisma = { $transaction: jest.fn().mockRejectedValue(err) };
    await expect(
      initiateEmergencyIncident(prisma as never, scope, req),
    ).rejects.toMatchObject({
      message: EMERGENCY_CONCURRENT_STEP,
    });
    await expect(
      initiateEmergencyIncident(prisma as never, scope, req),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows any other failure unchanged', async () => {
    const err = new Error('db');
    const prisma = { $transaction: jest.fn().mockRejectedValue(err) };
    await expect(
      initiateEmergencyIncident(prisma as never, scope, req),
    ).rejects.toBe(err);
  });
});
