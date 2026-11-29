import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { contextDenied } from './identity-contexts.helper';
import { operationDisabled } from './identity-requirement-gate';

/**
 * Feature 21 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009). The screens are
 * portal-owned and their states, keyboard operation and names are proved by
 * the portal identity FR-007 tests; this backend half proves that the denied
 * and disabled states a screen must render arrive as stable registered codes
 * with plain wording, so a client localises by code and never parses prose.
 */
describe('feature 21 FR-007 identity screen contract (portal screens proved in the portal lane)', () => {
  it('feature 21 BP-GLOBAL-AC-008 FR-007 the screens are portal-owned and proved in apps/portal/src/components/identity/__tests__ (identity-BP-GLOBAL-AC-008.FR-007.states.test.tsx, identity-FR-007.test.tsx); the backend contract behind them: denied and disabled identity states arrive as registered codes with plain wording', () => {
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
