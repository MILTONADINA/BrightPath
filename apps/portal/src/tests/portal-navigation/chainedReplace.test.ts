/**
 * P1-56 / Feature 41 FR-010: the "can call" side is read from source, so a path built
 * with chained `.replace` calls must still be read as its published operation.
 */
import { resolve } from 'node:path';
import { API_OPERATIONS } from '@brightpath/shared/api';
import { describe, expect, it } from 'vitest';
import { screenOperations } from './screen-operations.mjs';

const ROOT = resolve(process.cwd(), '../..');
const ISSUE = 'PlatformAdministratorInvitationsController_issue';
const called = (fixture: string) =>
  screenOperations(ROOT, `apps/portal/src/tests/portal-navigation/fixtures/${fixture}.ts`);

describe('screen operations read through chained replace calls', () => {
  it('has a path parameter to fill, so the planted callers exercise a second replace', () => {
    expect(API_OPERATIONS[ISSUE].path).toContain('{tenantId}');
  });

  it('reads the prefix strip followed by a filled parameter as the published operation', () => {
    expect(called('chainedReplaceCaller')).toEqual([ISSUE]);
  });

  it('reads the same two calls in the other order as the published operation', () => {
    expect(called('chainedReplaceReversedCaller')).toEqual([ISSUE]);
  });
});
