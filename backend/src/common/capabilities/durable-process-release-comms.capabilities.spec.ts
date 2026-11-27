import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES as CAP,
  assertDurableCommsOperationAdmitted,
  assertDurableProcessCapability,
  authorizeDurableCommsOperation,
  holdsDurableProcessCapability,
} from './durable-process-release-comms.capabilities';

function codeOf(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    return (error as DomainException).getResponse();
  }
  throw new Error('expected a denial');
}

describe('durable-process release/comms capabilities (deny by default)', () => {
  it('no role holds any capability while grants are empty', () => {
    expect(Object.values(CAP).length).toBeGreaterThan(0);
    for (const cap of Object.values(CAP)) {
      expect(holdsDurableProcessCapability(cap, ['admin', 'super_admin'])).toBe(
        false,
      );
      expect(holdsDurableProcessCapability(cap, undefined)).toBe(false);
    }
  });

  it('capability denial names only the operation', () => {
    const body = codeOf(() =>
      assertDurableProcessCapability(CAP.MESSAGE_EDIT, ['admin']),
    );
    expect(JSON.stringify(body)).toContain(ErrorCode.OPERATION_NOT_PERMITTED);
    expect(JSON.stringify(body)).toContain(CAP.MESSAGE_EDIT);
    expect(JSON.stringify(body)).not.toContain('admin');
  });

  it('admission refuses every operation absent from the release profile', () => {
    const body = codeOf(() =>
      assertDurableCommsOperationAdmitted(CAP.ANNOUNCEMENT_PUBLISH),
    );
    expect(JSON.stringify(body)).toContain(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });

  it('authorize checks admission before capability', () => {
    const body = codeOf(() =>
      authorizeDurableCommsOperation(CAP.MESSAGE_RETRACT, ['admin']),
    );
    expect(JSON.stringify(body)).toContain(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });
});
