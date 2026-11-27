import { ForbiddenException } from '@nestjs/common';
import { resolve } from 'path';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  AUTHORITY_FIELD_DECLARATION_EXCEPTIONS,
  isAuthorityFieldName,
  isDeclaredAuthorityInput,
} from '../common/validation/authority-field-denylist';
import { scanDtoProperties } from '../common/testing/dto-scan';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateRoleContextDto } from './dto/role-context.dto';
import { assertDeclaredTenantMatchesPrincipal } from './auth-username-scope.helper';

/**
 * Feature 53 FR-004 in the auth module: every authority-named DTO field is
 * either derived server-side (and therefore absent from the DTO) or an
 * explicitly declared input whose value is checked against the principal.
 */
const SRC_ROOT = resolve(__dirname, '..');
const properties = scanDtoProperties(SRC_ROOT);
const TENANT = '33333333-3333-4333-8333-333333333333';
const OTHER_TENANT = '44444444-4444-4444-8444-444444444444';

describe('FR-004 auth DTO authority fields are derived or declared', () => {
  it('FR-004 every auth/ authority-named DTO field is a declared input', () => {
    const undeclared = properties
      .filter((property) => property.id.startsWith('auth/'))
      .filter((property) => isAuthorityFieldName(property.property))
      .filter((property) => !isDeclaredAuthorityInput(property.id))
      .map((property) => property.id);
    expect(undeclared).toEqual([]);
  });

  it('FR-004 every declaration names a live DTO property and a principal check', () => {
    const live = new Set(properties.map((property) => property.id));
    expect(
      Object.entries(AUTHORITY_FIELD_DECLARATION_EXCEPTIONS).length,
    ).toBeGreaterThan(0);
    for (const [id, declaration] of Object.entries(
      AUTHORITY_FIELD_DECLARATION_EXCEPTIONS,
    )) {
      expect(live.has(id)).toBe(true);
      expect(declaration.check.length).toBeGreaterThan(10);
    }
  });

  it('FR-004 CreateRoleContextDto has no tenant field: the tenant is server-derived', () => {
    expect(
      isDeclaredAuthorityInput(
        'auth/dto/role-context.dto.ts::CreateRoleContextDto.tenant_id',
      ),
    ).toBe(false);
    expect(
      properties.some(
        (property) =>
          property.id ===
          'auth/dto/role-context.dto.ts::CreateRoleContextDto.tenant_id',
      ),
    ).toBe(false);
  });

  it('FR-004 a body tenant_id on POST /auth/roles/contexts is rejected as AUTHORITY_REJECTED, even when equal', async () => {
    const pipe = new BrightPathValidationPipe();
    const attempt = pipe.transform(
      {
        user_id: '22222222-2222-4222-8222-222222222222',
        role: 'teacher',
        tenant_id: TENANT,
      },
      { type: 'body', metatype: CreateRoleContextDto },
    );
    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await attempt.catch((error: DomainException) => {
      expect(error.code).toBe(ErrorCode.VALIDATION_FIELD_AUTHORITY_REJECTED);
    });
  });

  it('FR-004 the declared username tenantId must equal the principal tenant', () => {
    expect(() =>
      assertDeclaredTenantMatchesPrincipal(undefined, TENANT),
    ).not.toThrow();
    expect(() =>
      assertDeclaredTenantMatchesPrincipal(TENANT.toUpperCase(), TENANT),
    ).not.toThrow();
    expect(() =>
      assertDeclaredTenantMatchesPrincipal(OTHER_TENANT, TENANT),
    ).toThrow(ForbiddenException);
  });
});
