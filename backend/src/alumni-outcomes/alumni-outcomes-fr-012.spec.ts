/**
 * FR-012 (BP-BLUEPRINT-0732-001): availability and completion claims stay
 * tied to consent, privacy, money and release evidence; populated screens
 * and donation prototypes never complete a capability; the routes stay
 * denied while the rows are not admitted (FIRST_SCHOOL_PORTAL_V1 has none).
 */
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { evaluateCompletionClaim } from './alumni-journey-claims.helper';
import {
  ALUMNI_OUTCOMES_OPERATION_KEY,
  AlumniOutcomesActivationGuard,
} from './alumni-outcomes-activation.guard';

function context(metadata: unknown): {
  ctx: ExecutionContext;
  reflector: Reflector;
} {
  const reflector = new Reflector();
  jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(metadata);
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ authorizedRoles: ['admin'] }),
    }),
  } as unknown as ExecutionContext;
  return { ctx, reflector };
}

describe('FR-012 completion follows evidence; routes stay denied', () => {
  it('populated screens and a donation prototype leave completion unsupported', () => {
    const r = evaluateCompletionClaim({
      basis: ['POPULATED_SCREENS', 'DONATION_PROTOTYPE'],
    });
    expect(r.status).toBe('UNSUPPORTED');
    expect(r.missing).toEqual([
      'CONSENT',
      'PRIVACY',
      'MONEY',
      'RELEASE',
      'APPEARANCE_IS_NOT_EVIDENCE',
    ]);
  });

  it('only all four evidence refs support completion', () => {
    expect(
      evaluateCompletionClaim({
        consent_evidence_ref: 'C',
        privacy_evidence_ref: 'P',
        money_evidence_ref: 'M',
        release_evidence_ref: 'R',
      }).status,
    ).toBe('SUPPORTED');
  });

  // FR-016 refusal is a release-restricted runtime's answer (feature 49
  // "Stored holders", PROVISIONAL).
  beforeEach(() => {
    process.env.VERCEL_ENV = 'production';
  });
  afterEach(() => {
    delete process.env.VERCEL_ENV;
  });

  it('every feature-49 route answers RELEASE.OPERATION.DISABLED before any domain read', () => {
    const { ctx, reflector } = context({
      row: 'BP-BLUEPRINT-0732-001',
      capability: 'alumni.journeys.read',
    });
    const guard = new AlumniOutcomesActivationGuard(reflector);
    expect(() => guard.canActivate(ctx)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('a route without row metadata is refused, never admitted by absence', () => {
    const { ctx, reflector } = context(undefined);
    const guard = new AlumniOutcomesActivationGuard(reflector);
    expect(() => guard.canActivate(ctx)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      ALUMNI_OUTCOMES_OPERATION_KEY,
      expect.any(Array),
    );
  });
});
