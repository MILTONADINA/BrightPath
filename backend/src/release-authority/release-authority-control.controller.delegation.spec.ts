/**
 * ADR-007 control-plane transport (T3), the endpoints the main controller spec
 * does not drive: artifact admission, recovery and intent lookup. The
 * transport adds no authority: it attributes the request to the authenticated
 * principal, passes the server-side session reference, and maps the typed
 * outcome to one registered response. A malformed or unavailable outcome is
 * never a success.
 */
jest.mock('../auth/bff-session-authenticator', () => ({
  bffSessionIdOf: (principal: { sessionId?: unknown } | undefined) =>
    typeof principal?.sessionId === 'string' ? principal.sessionId : null,
}));
import { HttpException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { isPlainObject } from './release-authority-canonical.helper';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import type { ControlTransitionDto } from './release-authority-control.dto';
import {
  CONTROL_ACTOR_MISMATCH,
  CONTROL_OWNER_ACT_REFUSED,
  CONTROL_SESSION_REQUIRED,
} from './release-authority-control.transport.helper';

const DOCUMENT = JSON.stringify({ body: { kind: 'ARTIFACT' }, signatures: [] });
const INTENT = {
  intent_id: 'intent-1',
  request_id: 'request-1',
  actor_ref: 'owner',
};
const RECOVERY: ControlTransitionDto = {
  ...INTENT,
  target_key: 'target-1',
  manifest_digest: `sha256:${'c'.repeat(64)}`,
  from: 'SUSPENDED',
  to: 'ENABLED',
  expected_row_version: 4,
  owner_act: 'OWNER_SESSION',
  anti_rollback_receipt: 'receipt-1',
};

function operatorRequest(
  principal = 'owner',
  sessionId: string | null = 'session-1',
): AuthenticatedRequest {
  return { user: { sub: principal, sessionId } };
}

function harness() {
  const control = {
    admitArtifact: jest.fn(),
    admitProfile: jest.fn(),
    transition: jest.fn(),
    recover: jest.fn(),
    lookup: jest.fn(),
  };
  return {
    control,
    controller: new ReleaseAuthorityControlController(control as never),
  };
}

async function refusalOf(
  action: () => Promise<unknown>,
): Promise<{ status: number; code: string }> {
  try {
    await action();
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body: unknown = error.getResponse();
    const code =
      isPlainObject(body) && typeof body.code === 'string'
        ? body.code
        : 'NO_CODE';
    return { status: error.getStatus(), code };
  }
  throw new Error('expected a refusal');
}

describe('artifact admission transport', () => {
  it('delegates the exact document and intent behind the server-side session reference', async () => {
    const { control, controller } = harness();
    control.admitArtifact.mockResolvedValue({ outcome: 'ADMITTED' });

    await expect(
      controller.admitArtifact(operatorRequest(), {
        ...INTENT,
        document: DOCUMENT,
      }),
    ).resolves.toEqual({ outcome: 'ADMITTED' });

    expect(control.admitArtifact).toHaveBeenCalledWith(
      'session-1',
      DOCUMENT,
      INTENT,
    );
  });

  it('refuses a request attributed to another principal before the service', async () => {
    const { control, controller } = harness();

    await expect(
      refusalOf(() =>
        controller.admitArtifact(operatorRequest('someone-else'), {
          ...INTENT,
          document: DOCUMENT,
        }),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_ACTOR_MISMATCH });

    expect(control.admitArtifact).not.toHaveBeenCalled();
  });

  it('refuses a principal without a server-side web session before the service', async () => {
    const { control, controller } = harness();

    await expect(
      refusalOf(() =>
        controller.admitArtifact(operatorRequest('owner', null), {
          ...INTENT,
          document: DOCUMENT,
        }),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_SESSION_REQUIRED });

    expect(control.admitArtifact).not.toHaveBeenCalled();
  });
});

describe('recovery transport', () => {
  it('delegates the exact projected request behind the session reference', async () => {
    const { control, controller } = harness();
    control.recover.mockResolvedValue({ outcome: 'COMMITTED', row_version: 5 });

    await expect(
      controller.recover(operatorRequest(), RECOVERY),
    ).resolves.toEqual({ outcome: 'COMMITTED', row_version: 5 });

    expect(control.recover).toHaveBeenCalledWith('session-1', {
      target_key: 'target-1',
      manifest_digest: RECOVERY.manifest_digest,
      from: 'SUSPENDED',
      to: 'ENABLED',
      expected_row_version: 4,
      intent_id: 'intent-1',
      request_id: 'request-1',
      actor_ref: 'owner',
      owner_receipt: null,
      anti_rollback_receipt: 'receipt-1',
    });
  });

  it('refuses a recovery attributed to another principal before the service', async () => {
    const { control, controller } = harness();

    await expect(
      refusalOf(() =>
        controller.recover(operatorRequest('someone-else'), RECOVERY),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_ACTOR_MISMATCH });

    expect(control.recover).not.toHaveBeenCalled();
  });

  it('holds the owner-act ceiling: a stop-only act may not recover to ENABLED', async () => {
    const { control, controller } = harness();

    await expect(
      refusalOf(() =>
        controller.recover(operatorRequest(), {
          ...RECOVERY,
          owner_act: 'OWNER_SUSPEND',
        }),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_OWNER_ACT_REFUSED });

    expect(control.recover).not.toHaveBeenCalled();
  });

  it('maps a typed refusal to its registered response, never to a success', async () => {
    const { control, controller } = harness();
    control.recover.mockResolvedValue({
      outcome: 'REFUSED',
      code: 'SEQUENCE_ROLLBACK',
    });

    await expect(
      refusalOf(() => controller.recover(operatorRequest(), RECOVERY)),
    ).resolves.toEqual({
      status: 422,
      code: 'RELEASE_AUTHORITY_SEQUENCE_ROLLBACK',
    });
  });
});

describe('intent lookup transport', () => {
  it('resolves one intent under the caller session and makes counters wire-safe', async () => {
    const { control, controller } = harness();
    control.lookup.mockResolvedValue({
      outcome: 'FOUND',
      fence: { generation: 7n },
      history: [{ row_version: 2n }],
    });

    await expect(
      controller.lookup(operatorRequest(), { intentId: 'intent-1' }),
    ).resolves.toEqual({
      outcome: 'FOUND',
      fence: { generation: 7 },
      history: [{ row_version: 2 }],
    });

    expect(control.lookup).toHaveBeenCalledWith('session-1', 'intent-1');
  });

  it('refuses a lookup without a server-side session before the service', async () => {
    const { control, controller } = harness();

    await expect(
      refusalOf(() =>
        controller.lookup(operatorRequest('owner', null), {
          intentId: 'intent-1',
        }),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_SESSION_REQUIRED });

    expect(control.lookup).not.toHaveBeenCalled();
  });

  it('answers an intent of another principal as not found', async () => {
    const { control, controller } = harness();
    control.lookup.mockResolvedValue({
      outcome: 'REFUSED',
      code: 'INTENT_NOT_ACCESSIBLE',
    });

    await expect(
      refusalOf(() =>
        controller.lookup(operatorRequest(), { intentId: 'intent-9' }),
      ),
    ).resolves.toEqual({
      status: 404,
      code: 'RELEASE_AUTHORITY_INTENT_NOT_ACCESSIBLE',
    });
  });

  it.each([
    ['a missing outcome', null],
    ['an unavailable outcome', { outcome: 'UNAVAILABLE' }],
    ['a refusal without a code', { outcome: 'REFUSED', code: '' }],
    [
      'a counter too large to serialise exactly',
      { outcome: 'FOUND', fence: { generation: 2n ** 60n } },
    ],
  ])('%s is unavailable, never a success', async (_label, outcome) => {
    const { control, controller } = harness();
    control.lookup.mockResolvedValue(outcome);

    await expect(
      refusalOf(() =>
        controller.lookup(operatorRequest(), { intentId: 'intent-1' }),
      ),
    ).resolves.toEqual({ status: 503, code: 'RELEASE_AUTHORITY_UNAVAILABLE' });
  });
});
