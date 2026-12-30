import {
  evaluateCompletionClaim as f49EvaluateCompletionClaim,
  NON_EVIDENCE as F49_NON_EVIDENCE,
} from '../alumni-outcomes/alumni-journey-claims.helper';
import { AlumniModule } from './alumni.module';
import { AlumniController } from './alumni.controller';

describe('AlumniModule', () => {
  // Static-path alumni controllers must register before AlumniController,
  // whose @Get(':id') would otherwise shadow /alumni/events etc. (400 uuid).
  it('registers AlumniController last so its :id route never shadows a static path', () => {
    const controllers = Reflect.getMetadata('controllers', AlumniModule) as
      unknown[] | undefined;
    expect(controllers?.length).toBeGreaterThan(1);
    expect(controllers?.indexOf(AlumniController)).toBe(
      (controllers?.length ?? 0) - 1,
    );
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive', () => {
  it('BP-BLUEPRINT-0732-AC-001 keeps completion unsupported for populated screens and donation prototypes without consent privacy money and release evidence', () => {
    expect(
      f49EvaluateCompletionClaim({
        basis: ['POPULATED_SCREENS', 'DONATION_PROTOTYPE'],
      }),
    ).toEqual({
      status: 'UNSUPPORTED',
      missing: [
        'CONSENT',
        'PRIVACY',
        'MONEY',
        'RELEASE',
        'APPEARANCE_IS_NOT_EVIDENCE',
      ],
    });
    const all = {
      consent_evidence_ref: 'C',
      privacy_evidence_ref: 'P',
      money_evidence_ref: 'M',
      release_evidence_ref: 'R',
    };
    for (const key of Object.keys(all) as Array<keyof typeof all>) {
      expect(f49EvaluateCompletionClaim({ ...all, [key]: null }).status).toBe(
        'UNSUPPORTED',
      );
    }
    for (const basis of F49_NON_EVIDENCE) {
      expect(
        f49EvaluateCompletionClaim({ ...all, basis: [basis] }).status,
      ).toBe('UNSUPPORTED');
    }
    expect(f49EvaluateCompletionClaim(all).status).toBe('SUPPORTED');
  });
});
