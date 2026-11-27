import {
  projectResponse,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';
import {
  ROLE_CONTEXT_RESPONSE_SELECT,
  toRoleContextResponse,
  toRoleContextResponseOrNull,
} from './role-context-response.mapper';
import {
  ApiDtoErrorsRoleContextPageResponseDto,
  ApiDtoErrorsRoleContextResponseDto,
} from './dto/role-context-response.dto';
import { ApiDtoErrorsImpersonationStartResponseDto } from './dto/auth-impersonation-response.dto';
import { ApiDtoErrorsTenantProfileIdentityResponseDto } from './dto/auth-identity-response.dto';
import { ApiDtoErrorsGenerateVerificationResponseDto } from './dto/auth-verification-response.dto';
import { PasskeyRegistrationOptionsResultDto } from './dto/passkey.dto';
import { ApiDtoErrorsSecurityCheckResponseDto } from '../common/dto/health-admin-response.dto';
import { ApiDtoErrorsDetailedHealthResponseDto } from '../common/dto/health-status-response.dto';
import { RolesContextsController } from './roles-contexts.controller';
import { RESPONSE_DTO_KEY } from '../common/validation/response-projection';

/**
 * Feature 53 FR-006: each auth/common operation returns only its response DTO.
 * The body is built by an explicit mapper (named columns) and the interceptor
 * projection drops anything a service adds beyond the DTO.
 */
const ROW = {
  id: '11111111-1111-4111-8111-111111111111',
  user_id: '22222222-2222-4222-8222-222222222222',
  tenant_id: '33333333-3333-4333-8333-333333333333',
  organization_id: null,
  role: 'teacher',
  department: null,
  title: 'Form tutor',
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-02T00:00:00Z'),
};

describe('FR-006 role-context responses come from an explicit mapper', () => {
  it('FR-006 selects exactly the response DTO columns from user_roles', () => {
    expect(Object.keys(ROLE_CONTEXT_RESPONSE_SELECT).sort()).toEqual(
      [
        'created_at',
        'department',
        'id',
        'organization_id',
        'role',
        'tenant_id',
        'title',
        'updated_at',
        'user_id',
      ].sort(),
    );
  });

  it('FR-006 the mapper never spreads the row: an extra column is not copied', () => {
    const withInternal = { ...ROW, internal_flag: true, grant_secret: 'x' };
    const mapped = toRoleContextResponse(withInternal);
    expect(mapped).not.toHaveProperty('internal_flag');
    expect(mapped).not.toHaveProperty('grant_secret');
    expect(
      undeclaredResponseKeys(ApiDtoErrorsRoleContextResponseDto, mapped),
    ).toEqual([]);
    expect(toRoleContextResponseOrNull(null)).toBeNull();
  });

  it('FR-006 a page projection drops an extra field on a nested item', () => {
    const body = {
      items: [{ ...ROW, leaked: 'x' }],
      hasMore: false,
      nextCursor: null,
      debug: true,
    };
    const projected = projectResponse(
      ApiDtoErrorsRoleContextPageResponseDto,
      body,
    ) as { items: Record<string, unknown>[] };
    expect(projected).not.toHaveProperty('debug');
    expect(projected.items[0]).not.toHaveProperty('leaked');
    expect(projected.items[0].id).toBe(ROW.id);
  });

  it('FR-006 the controller binds the page DTO on GET /auth/roles/contexts', () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        RolesContextsController.prototype.getAllContexts,
      ),
    ).toBe(ApiDtoErrorsRoleContextPageResponseDto);
  });
});

describe('FR-006 other auth and health DTOs keep the current wire fields only', () => {
  it('FR-006 impersonation start keeps session + token and drops extras', () => {
    const projected = projectResponse(
      ApiDtoErrorsImpersonationStartResponseDto,
      {
        session: {
          id: 's',
          admin_id: 'a',
          target_user_id: 't',
          target_tenant_id: 'tt',
          started_at: 'x',
          expires_at: 'y',
          reason: 'never echoed',
        },
        token: 'impersonation_s',
        tenant_secret: 'nope',
      },
    );
    expect(projected).toEqual({
      session: {
        id: 's',
        admin_id: 'a',
        target_user_id: 't',
        target_tenant_id: 'tt',
        started_at: 'x',
        expires_at: 'y',
      },
      token: 'impersonation_s',
    });
  });

  it('FR-006 profile identity keeps id/email/full_name/tenant_id only', () => {
    expect(
      projectResponse(ApiDtoErrorsTenantProfileIdentityResponseDto, {
        id: 'u',
        email: 'e@example.test',
        full_name: 'N',
        tenant_id: 't',
        password_hash: 'x',
      }),
    ).toEqual({
      id: 'u',
      email: 'e@example.test',
      full_name: 'N',
      tenant_id: 't',
    });
  });

  it('FR-006 verification keeps the optional test-only code key declared', () => {
    expect(
      projectResponse(ApiDtoErrorsGenerateVerificationResponseDto, {
        success: true,
        challengeId: 'c',
        message: 'Verification code sent',
        identifier: 'email:x',
      }),
    ).toEqual({
      success: true,
      challengeId: 'c',
      message: 'Verification code sent',
    });
  });

  it('FR-006 passkey options keep the WebAuthn extensions and hints', () => {
    const projected = projectResponse(PasskeyRegistrationOptionsResultDto, {
      ceremonyId: 'c',
      options: {
        publicKey: {
          challenge: 'ch',
          rp: { name: 'BrightPath', id: 'example.test' },
          user: { id: 'h', name: 'n', displayName: 'd' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          extensions: { credProps: true },
          hints: [],
        },
      },
    }) as { options: { publicKey: Record<string, unknown> } };
    expect(projected.options.publicKey.extensions).toEqual({ credProps: true });
    expect(projected.options.publicKey.hints).toEqual([]);
  });

  it('FR-006 security check keeps nested RLS rows and drops extras', () => {
    const projected = projectResponse(ApiDtoErrorsSecurityCheckResponseDto, {
      passed: 1,
      total: 2,
      checks: [
        {
          name: 'RLS enabled with policies',
          passed: false,
          tables: [
            {
              table: 'profiles',
              rlsEnabled: true,
              policyPresent: false,
              passed: false,
              policy_sql: 'x',
            },
          ],
        },
      ],
    }) as { checks: { tables: Record<string, unknown>[] }[] };
    expect(projected.checks[0].tables[0]).not.toHaveProperty('policy_sql');
  });

  it('FR-006 detailed health keeps the dependency map whole', () => {
    const body = {
      status: 'degraded',
      version: 'v',
      provider: 'local',
      uptime: 1,
      checks: { database: { status: 'up' }, cache: { status: 'down' } },
      env: 'leak',
    };
    expect(
      projectResponse(ApiDtoErrorsDetailedHealthResponseDto, body),
    ).toEqual({
      status: 'degraded',
      version: 'v',
      provider: 'local',
      uptime: 1,
      checks: body.checks,
    });
  });
});
