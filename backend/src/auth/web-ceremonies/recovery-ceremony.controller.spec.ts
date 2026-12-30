import { NotFoundException } from '@nestjs/common';
import {
  IDENTITY_OPAQUE_MESSAGE,
  LINK_COMPLETED_MESSAGE,
} from './ceremony-catalogue';
import { RecoveryCeremonyController } from './recovery-ceremony.controller';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { invitationSetupAdmission } from './first-school-invitation-setup.helper';
import type { IdentityRequirementId } from '../../identity/identity-requirement-gate';
import {
  RELEASE_AUTHORITY_ADMISSION,
  catalogueOperationIdForRoute,
  type ReleaseAuthorityAdmission,
} from '../../release-authority/release-authority-gate.helper';
import {
  manifestAdmitsRoute,
  type RouteAdmissionRequest,
} from '../../release-authority/runtime-operation-admission.helper';
import { WEB_CEREMONIES_RUNTIME } from './web-ceremonies.token';

describe('RecoveryCeremonyController', () => {
  const recovery = {
    startRecovery: jest.fn().mockResolvedValue(undefined),
    complete: jest.fn().mockResolvedValue(undefined),
  };
  const ctl = new RecoveryCeremonyController({ recovery } as never);
  const dto = { token: 'tok', new_password: 'pw', intent_id: 'i-1' } as never;

  beforeEach(() => jest.clearAllMocks());

  it('answers recovery start with the same opaque message for any account', async () => {
    await expect(
      ctl.startRecovery({ email: 'x@y.z' } as never),
    ).resolves.toEqual({ message: IDENTITY_OPAQUE_MESSAGE });
    expect(recovery.startRecovery).toHaveBeenCalledWith('x@y.z', undefined);
  });

  it('completes recovery and setup with the ceremony kind and admitted origin', async () => {
    await expect(
      ctl.completeRecovery(dto, {
        headers: { origin: 'https://portal' },
      } as never),
    ).resolves.toEqual({ message: LINK_COMPLETED_MESSAGE });
    expect(recovery.complete).toHaveBeenLastCalledWith(
      'PASSWORD_RECOVERY',
      'tok',
      'pw',
      'i-1',
      'https://portal',
    );
    await ctl.completeSetup(dto, { headers: {} } as never);
    expect(recovery.complete).toHaveBeenLastCalledWith(
      'ACCOUNT_SETUP',
      'tok',
      'pw',
      'i-1',
      '',
    );
  });

  it('routes an invitation token to the invitation setup step, never the ceremony link', async () => {
    const invitationSetup = {
      complete: jest.fn().mockResolvedValue(undefined),
    };
    const withSetup = new RecoveryCeremonyController({
      recovery,
      invitationSetup,
      admitInvitationSetup: jest.fn(),
    } as never);
    const token = 'd'.repeat(64);
    await expect(
      withSetup.completeSetup(
        {
          token,
          new_password: 'pw',
          intent_id: 'i-1',
          contact_email: 'invitee@school.example',
        } as never,
        { headers: { origin: 'https://portal' } } as never,
      ),
    ).resolves.toEqual({ message: LINK_COMPLETED_MESSAGE });
    expect(invitationSetup.complete).toHaveBeenCalledWith({
      token,
      contactEmail: 'invitee@school.example',
      newPassword: 'pw',
    });
    expect(recovery.complete).not.toHaveBeenCalled();

    // The typed address is the only thing that can bind the invitation's
    // contact digest: without it the request is the one generic refusal.
    await expect(
      withSetup.completeSetup(
        { token, new_password: 'pw', intent_id: 'i-1' } as never,
        { headers: {} } as never,
      ),
    ).rejects.toMatchObject({ code: 'AUTH.CEREMONY.LINK_INVALID' });
  });

  it('is not routable without a configured runtime', async () => {
    const off = new RecoveryCeremonyController(null);
    await expect(
      off.startRecovery({ email: 'x' } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      off.completeSetup(dto, { headers: {} } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(recovery.complete).not.toHaveBeenCalled();
  });
});

describe('setup/complete release check for an invitation (BP-INVITATION-ACCEPT-001)', () => {
  const invitationSetup = { complete: jest.fn() };
  const recovery = { complete: jest.fn(), startRecovery: jest.fn() };
  const ADMITTING = {
    admitted: new Set<IdentityRequirementId>(['BP-INVITATION-ACCEPT-001']),
    cellOverrides: {
      'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' as const },
    },
  };
  const EMPTY = {
    admitted: new Set<IdentityRequirementId>(),
    cellOverrides: {},
  };
  const PATH = '/auth/web-session/setup/complete';
  const savedNodeEnv = process.env.NODE_ENV;
  let app: INestApplication | undefined;
  let routeAdmitted: boolean | undefined;

  afterEach(async () => {
    process.env.NODE_ENV = savedNodeEnv;
    await app?.close();
    app = undefined;
    jest.clearAllMocks();
  });

  /** The real gate, recording what the context it was handed can see. */
  function observedAdmission(
    release: Parameters<typeof invitationSetupAdmission>[0],
  ): ReturnType<typeof invitationSetupAdmission> {
    const gate = invitationSetupAdmission(release);
    return (context) => {
      routeAdmitted = manifestAdmitsRoute(
        context?.switchToHttp().getRequest<RouteAdmissionRequest>(),
      );
      gate(context);
    };
  }

  async function post(
    release: Parameters<typeof invitationSetupAdmission>[0],
    token: string,
    restricted: boolean,
  ) {
    const module = await Test.createTestingModule({
      controllers: [RecoveryCeremonyController],
      providers: [
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            invitationSetup,
            recovery,
            admitInvitationSetup: observedAdmission(release),
          },
        },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    if (restricted) {
      // The ADR-007 decision naming this very route, as the global guard leaves it.
      app.use(
        (req: RouteAdmissionRequest, _res: unknown, next: () => void): void => {
          const id = catalogueOperationIdForRoute('POST', PATH);
          req[RELEASE_AUTHORITY_ADMISSION] = {
            operation_id: id,
          } as ReleaseAuthorityAdmission;
          next();
        },
      );
      process.env.NODE_ENV = 'production';
    }
    await app.init();
    return request(app.getHttpServer() as Parameters<typeof request>[0])
      .post(PATH)
      .send({
        token,
        contact_email: 'invitee@school.example',
        new_password: 'pw',
        intent_id: 'i-1',
      });
  }

  const INVITATION = 'd'.repeat(64);

  it('refuses an invitation when no profile admits acceptance', async () => {
    const response = await post(EMPTY, INVITATION, false);
    expect(response.status).toBe(404);
    expect(response.text).toContain('RELEASE.OPERATION.DISABLED');
    expect(invitationSetup.complete).not.toHaveBeenCalled();
  });

  it('accepts an invitation under a staging profile that admits acceptance', async () => {
    const response = await post(ADMITTING, INVITATION, false);
    expect(response.status).toBe(200);
    expect(invitationSetup.complete).toHaveBeenCalledTimes(1);
  });

  it('refuses in a release-restricted runtime while cell 005 is PENDING, although the route is admitted', async () => {
    const response = await post(ADMITTING, INVITATION, true);
    expect(routeAdmitted).toBe(true);
    expect(response.status).toBe(404);
    expect(response.text).toContain('RELEASE.OPERATION.DISABLED');
    expect(invitationSetup.complete).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'leaves setup without an invitation unchanged (restricted: %s)',
    async (restricted) => {
      const response = await post(EMPTY, 'ceremony-link-token', restricted);
      expect(response.status).toBe(200);
      expect(recovery.complete).toHaveBeenCalledWith(
        'ACCOUNT_SETUP',
        'ceremony-link-token',
        'pw',
        'i-1',
        '',
      );
      expect(invitationSetup.complete).not.toHaveBeenCalled();
    },
  );
});
