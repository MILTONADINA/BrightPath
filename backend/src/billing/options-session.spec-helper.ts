import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import {
  evaluateElevation,
  type ElevationRequest,
} from '../auth/web-credentials/session-elevation.policy';

export function intake(tenantId: string, actor: string, proof: () => string) {
  const identity: {
    tenant_id?: string;
    role?: string;
    impersonationSessionId?: string;
  } = {};
  const policy = {
    sessionHandle: (req: { headers: Record<string, string> }) =>
      req.headers['x-as'] ?? actor,
    assertRequest: () => undefined,
  };
  const guard = new BffRequestIntakeGuard(
    policy as never,
    {
      authenticate: jest.fn((userId: string) => ({
        userId,
        sub: userId,
        tenant_id: tenantId,
        sessionId: userId,
        ...identity,
      })),
    } as never,
  );
  const provider = {
    provide: WEB_CEREMONIES_RUNTIME,
    useValue: {
      context: {
        policy,
        crypto: { digestHandle: () => 'digest' },
        store: {
          load: (userId: string) => ({
            binding: { userId, tenantId, generation: 1, sessionId: userId },
          }),
        },
      },
      purposeElevation: new PurposeElevationVerifier({
        bindings: {
          active: jest
            .fn()
            .mockResolvedValue([
              { providerFactorId: 'factor', factorVersion: 1 },
            ]),
        },
        elevations: {
          decide: (req: ElevationRequest) =>
            Promise.resolve(
              evaluateElevation(
                proof() === 'missing'
                  ? null
                  : {
                      ...req,
                      purpose: 'SCHOOL_DUTY',
                      factorId: 'factor',
                      factorVersion: 1,
                      grantedAt: new Date(0),
                      expiresAt: new Date(proof() === 'expired' ? 100 : 200),
                      revokedAt: null,
                    },
                req,
                100,
              ),
            ),
        },
      }),
    },
  };
  return { guard, provider, identity };
}
