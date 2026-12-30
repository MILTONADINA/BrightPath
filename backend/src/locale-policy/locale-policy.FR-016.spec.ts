// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts the dangerousness refusal appears only at the named refusal sites.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../prisma/prisma.service';
import { checkSingleDomain } from '../common/graph-locale-policy-policy-helper';
import { mockPrisma, TENANT } from './locale-policy-fixtures.spec-helper';
import {
  FORBIDDEN_SAFEGUARDING_DERIVATIONS,
  LocalePolicySafeguardingBoundaryGuard,
} from './locale-policy-safeguarding-boundary.guard';

/**
 * FR-016 (BP-SAFEGUARDING-DOMAIN-BOUNDARY-001): transport/location, counselling
 * and conduct data cannot combine into a dangerousness label or automatic police
 * report; each domain needs its own authority.
 */
function ctx(domains: string[] | undefined) {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(domains),
  } as unknown as Reflector;
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ user: { tenant_id: TENANT, sub: 'a' } }),
    }),
  } as unknown as ExecutionContext;
  return { reflector, context };
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return name.endsWith('.ts') &&
      !name.endsWith('.spec.ts') &&
      !name.endsWith('.spec-helper.ts')
      ? [path]
      : [];
  });
}

describe('FR-016 safeguarding domains never combine', () => {
  it('allows exactly one known domain', () => {
    expect(checkSingleDomain(['counselling']).ok).toBe(true);
    expect(checkSingleDomain(['counselling', 'counselling']).ok).toBe(true);
    expect(checkSingleDomain(['counselling', 'conduct']).ok).toBe(false);
    expect(
      checkSingleDomain(['transport_location', 'counselling', 'conduct']).ok,
    ).toBe(false);
    expect(checkSingleDomain([]).ok).toBe(false);
    expect(checkSingleDomain(['risk']).ok).toBe(false);
  });

  it('denies a cross-domain handler and audits the denial without identifiers', async () => {
    const db = mockPrisma();
    const { reflector, context } = ctx([
      'transport_location',
      'counselling',
      'conduct',
    ]);
    const guard = new LocalePolicySafeguardingBoundaryGuard(
      reflector,
      db as unknown as PrismaService,
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(db.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: null,
        resource_id: null,
        action: 'safeguarding.cross_domain.denied',
        changes: { domain_count: 3 },
      }),
    });
  });

  it('admits a single-domain handler with no audit', async () => {
    const db = mockPrisma();
    const { reflector, context } = ctx(['conduct']);
    const guard = new LocalePolicySafeguardingBoundaryGuard(
      reflector,
      db as unknown as PrismaService,
    );
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });

  it('static check: no backend source derives a combined label, truancy inference or automatic police report', () => {
    const root = join(__dirname, '..');
    const self = join(
      __dirname,
      'locale-policy-safeguarding-boundary.guard.ts',
    );
    const pattern = new RegExp(
      FORBIDDEN_SAFEGUARDING_DERIVATIONS.join('|'),
      'i',
    );
    // Later features name these terms ONLY to refuse them (deny-lists,
    // refusal codes and their doc comments). Each such site is listed here
    // exactly, so any new file that mentions a forbidden derivation still
    // fails until it is reviewed as a refusal, never as a derivation.
    const REFUSAL_SITES = [
      // grade-view keys that may never be projected
      'academic-publication/grade-version-view.helper.ts',
      // FORBIDDEN_INCIDENT_INFERENCES (security operations FR-004)
      'common/graph-security-operations-policy-helper.ts',
      // FORBIDDEN_KEYS of a counseling audit fact
      'counseling/counseling-audit-fact.helper.ts',
      // decision-support sources exclude labels (doc comment)
      'disciplinary/dto/conduct-decision-support.dto.ts',
      // refuses a dangerousness label built from conduct data
      'disciplinary/conduct/conduct-disclosure.policy.ts',
      // FORBIDDEN_SOURCES + DANGEROUSNESS_LABEL_DENIED refusal
      'disciplinary/conduct/conduct-no-automation.policy.ts',
      'disciplinary/conduct/conduct-errors.ts',
      // "computes no dangerousness, score or label" (doc comments)
      'security-ops/security-incident-evidence.service.ts',
      'security-ops/security-incident-evidence.helper.ts',
    ].sort();
    const hits = sourceFiles(root)
      .filter(
        (file) => file !== self && pattern.test(readFileSync(file, 'utf8')),
      )
      .map((file) =>
        file
          .slice(root.length + 1)
          .split('\\')
          .join('/'),
      )
      .sort();
    expect(hits).toEqual(REFUSAL_SITES);
  });
});
