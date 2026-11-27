import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { contextDenied } from './identity-contexts.helper';
import { operationDisabled } from './identity-requirement-gate';

/**
 * Feature 21 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009). The screens are
 * portal-owned, so this backend lane can prove only that the denied and
 * disabled states a screen must render arrive as stable registered codes
 * with plain wording, so a client localises by code and never parses prose.
 */
describe('feature 21 FR-007 identity screen contract (unproven row, see the test title)', () => {
  it('feature 21 BP-GLOBAL-AC-008 FR-007 NOT_PROVEN (WCAG 2.2 AA, loading/empty/error/offline/denied states, keyboard operation, screen-reader names and MUI v7 are properties of portal screens; no screen of this feature is tested in this backend lane): denied and disabled identity states arrive as registered codes with plain wording', () => {
    const states: Array<[HttpException, string]> = [
      [operationDisabled(), ErrorCode.RELEASE_OPERATION_DISABLED],
      [contextDenied(), ErrorCode.IDENTITY_CONTEXT_DENIED],
    ];
    for (const [error, code] of states) {
      const body = error.getResponse() as { code: string; message: string };
      expect(body.code).toBe(code);
      expect(body.code).toMatch(/^[A-Z]+(\.[A-Z_]+)+$/);
      expect(body.message.length).toBeLessThanOrEqual(80);
    }
  });
});
