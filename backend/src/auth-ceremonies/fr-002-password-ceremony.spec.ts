import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from '../common/errors/error-codes';
import { BffLoginDto } from '../auth/dto/bff-web-session.dto';
import { AuthHookController } from '../auth/auth-hook.controller';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { SecurityService } from '../security/security.service';
import { CeremonyReleaseGuard } from './ceremony-release.guard';
import { LegacyCredentialWriteGuard } from './legacy-credential-write.guard';
import {
  inventoryCredentialMaterial,
  QUARANTINED_CREDENTIAL_COLUMNS,
} from './credential-material-inventory.helper';
import {
  loadPasswordLoginBudgetConfig,
  PASSWORD_LOGIN_BUDGET_VARIABLES,
  PasswordLoginBudget,
} from './password-login-budget.helper';
import { PasswordLoginBudgetGuard } from './password-login-budget.guard';
import { SECRET_CANARY } from './auth-ceremonies.fixtures.spec-helper';
import {
  outcome,
  PASSWORD_BUDGET_ENV,
  passwordLoginHarness,
  sharedBudgetTable,
} from './password-login.fixtures.spec-helper';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

// FR-002 (BP-IDENTITY-PASSWORD-001, BP-BLUEPRINT-0042/0104/0113/0143/0144/0148):
// provider password ceremony through the BFF; identity-opaque failures;
// durable bounded budgets that cannot lock a school out; no BrightPath
// password, TOTP or backup-code material in tables, writes, logs or
// diagnostics; no truncation or invented composition rule.

const httpCtx = (req: Record<string, unknown>) =>
  ({ switchToHttp: () => ({ getRequest: () => req }) }) as unknown as ExecutionContext;

describe('FR-002 password ceremony', () => {
  describe('configuration (O-05-3: values are configuration, never code defaults)', () => {
    it('loads the planning values from env', () => {
      const r = loadPasswordLoginBudgetConfig(PASSWORD_BUDGET_ENV);
      expect(r.ok).toBe(true);
    });

    it.each(PASSWORD_LOGIN_BUDGET_VARIABLES)('missing %s denies every sign-in', async (name) => {
      const env = { ...PASSWORD_BUDGET_ENV };
      delete env[name];
      const h = passwordLoginHarness(env);
      const r = await outcome(h.signIn('staff@school.example', 'correct horse', '10.0.0.1'));
      expect(r.status).toBe(429);
      expect(h.provider.calls).toHaveLength(0);
    });

    it('has no numeric fallback in source', () => {
      const src = readFileSync(join(__dirname, 'password-login-budget.helper.ts'), 'utf8');
      expect(src).not.toMatch(/\?\?\s*\d|\|\|\s*\d/);
    });
  });

  describe('identity-opaque outcomes (BP-BLUEPRINT-0104-R01)', () => {
    it.each([
      ['unknown@school.example', 'whatever'],
      ['disabled@school.example', 'x'],
      ['nocred@school.example', 'anything'],
      ['staff@school.example', 'wrong password'],
    ])('%s answers the same 401 body and class', async (email, password) => {
      const h = passwordLoginHarness();
      const r = await outcome(h.signIn(email, password, '10.0.0.1'));
      expect(r).toEqual({
        status: 401,
        body: { message: 'Authentication failed', error: 'Unauthorized', statusCode: 401 },
      });
    });

    it('success issues a session with no provider token in the result', async () => {
      const h = passwordLoginHarness();
      const r = (await h.signIn('staff@school.example', 'correct horse', '10.0.0.1')) as Record<string, unknown>;
      expect(r.handle).toBe('opaque-handle');
      expect(JSON.stringify(r.principal)).not.toContain('access:');
    });
  });

  describe('durable budgets (BP-BLUEPRINT-0113-R02)', () => {
    it('charges identifier, source and global budgets before the provider call', async () => {
      const seenScopes: string[] = [];
      const budgets = {
        charge: async (_c: unknown, charges: Array<{ scope: string }>) => {
          charges.forEach((c) => seenScopes.push(c.scope));
          return true;
        },
      };
      const cfg = loadPasswordLoginBudgetConfig(PASSWORD_BUDGET_ENV);
      await new PasswordLoginBudget(budgets as never, cfg).admit('a@b.example', '10.0.0.1');
      expect(seenScopes).toEqual([
        'password-login:identifier',
        'password-login:source',
        'password-login:global',
      ]);
    });

    it('stores neither the clear identifier nor the clear source address', async () => {
      const h = passwordLoginHarness();
      await outcome(h.signIn('victim@school.example', 'guess', '203.0.113.7'));
      const stored = JSON.stringify(h.budgetTable.seen);
      expect(stored).not.toContain('victim@school.example');
      expect(stored).not.toContain('203.0.113.7');
    });

    it('a store failure is degraded (generic 429 + alert), never open', async () => {
      const h = passwordLoginHarness();
      h.budgetTable.fail();
      const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const r = await outcome(h.signIn('staff@school.example', 'correct horse', '10.0.0.1'));
      expect(r.status).toBe(429);
      expect((r.body as { code: string }).code).toBe(ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED);
      expect(h.provider.calls).toHaveLength(0);
      expect(log).toHaveBeenCalledWith(expect.stringContaining('budget_degraded'));
      expect(JSON.stringify(log.mock.calls)).not.toContain('staff@school.example');
      log.mockRestore();
    });

    it('the guard charges before validation and never reads the password', async () => {
      const t = sharedBudgetTable();
      const prev = { ...process.env };
      Object.assign(process.env, PASSWORD_BUDGET_ENV);
      const guard = new PasswordLoginBudgetGuard(t.db);
      process.env = prev;
      const body: Record<string, unknown> = { email: 'staff@school.example' };
      Object.defineProperty(body, 'password', {
        get: () => {
          throw new Error('password read by guard');
        },
      });
      await expect(guard.canActivate(httpCtx({ body, ip: '10.0.0.1' }))).resolves.toBe(true);
      expect(t.seen).toHaveLength(3);
    });

    it('is wired onto the BFF login route', () => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, BffWebSessionController.prototype.login);
      expect(guards).toContain(PasswordLoginBudgetGuard);
    });
  });

  describe('no password material (BP-BLUEPRINT-0042-R01, -0143-R01, -0144-R01, -0148-R02)', () => {
    it('the DTO has no Transform/trim and keeps paste, Unicode and long input intact', async () => {
      for (const password of [' padded paste\t', SECRET_CANARY, 'é'.repeat(500), 'a'.repeat(1024)]) {
        const dto = plainToInstance(BffLoginDto, { email: 'staff@school.example', password });
        expect(await validate(dto)).toHaveLength(0);
        expect(dto.password).toBe(password);
      }
    });

    it('session writes carry no password', async () => {
      const h = passwordLoginHarness();
      h.provider.setPassword('staff@school.example', SECRET_CANARY);
      await h.signIn('staff@school.example', SECRET_CANARY, '10.0.0.1');
      expect(JSON.stringify(h.writes)).not.toContain(SECRET_CANARY);
    });

    it('lists every quarantined legacy column and reports counts only', async () => {
      const db = {
        // Prisma.Sql objects, or a tagged-template call (the retired users
        // columns are counted by the feature 34 inventory, FR-009).
        $queryRaw: jest.fn(async (sql: { sql?: string; strings?: string[] } | readonly string[]) => {
          const text = Array.isArray(sql)
            ? sql.join('?')
            : ((sql as { sql?: string }).sql ?? ((sql as { strings?: string[] }).strings ?? []).join('?'));
          if (text.includes('information_schema')) {
            return QUARANTINED_CREDENTIAL_COLUMNS.map((c) => ({ table_name: c.table, column_name: c.column }));
          }
          expect(text).toMatch(/SELECT count\(\*\)::int AS n/);
          return [{ n: 2 }];
        }),
      };
      const inv = await inventoryCredentialMaterial(db as never);
      expect(inv).toHaveLength(QUARANTINED_CREDENTIAL_COLUMNS.length);
      for (const e of inv) expect(Object.keys(e).sort()).toEqual(['column', 'populatedRows', 'present', 'table']);
    });

    it('a migration quarantines the legacy columns with static statements', () => {
      const dir = join(__dirname, '../../../supabase/migrations');
      const file = readdirSync(dir).find((f) => f.endsWith('_05_credential_column_quarantine.sql'));
      expect(file).toBeDefined();
      const sql = readFileSync(join(dir, file as string), 'utf8');
      // Statements only: the header comment documents "no DO/EXECUTE loops".
      const statements = sql.replace(/--[^\n]*/g, '');
      expect(statements).toMatch(/REVOKE ALL ON TABLE/);
      expect(statements).not.toMatch(/\bDO\s+\$|\bEXECUTE\b|DROP\s+COLUMN|DROP\s+TABLE/i);
      for (const t of ['users', 'user_2fa', 'user_mfa', 'backup_codes', 'mfa_backup_codes']) {
        expect(sql).toContain(`REVOKE ALL ON TABLE public.${t} FROM anon;`);
        expect(sql).toContain(`REVOKE ALL ON TABLE public.${t} FROM authenticated;`);
      }
      expect(sql).not.toMatch(/GRANT SELECT \([^)]*password_hash/);
      expect(sql).not.toMatch(/GRANT SELECT \([^)]*two_factor_secret/);
    });

    it('legacy BrightPath TOTP/backup-code write routes are denied, reads pass', () => {
      const g = new LegacyCredentialWriteGuard();
      expect(g.canActivate(httpCtx({ method: 'GET' }))).toBe(true);
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        try {
          g.canActivate(httpCtx({ method }));
          throw new Error('not denied');
        } catch (e) {
          expect((e as { getResponse: () => { code: string } }).getResponse().code).toBe(
            ErrorCode.RELEASE_OPERATION_DISABLED,
          );
        }
      }
    });
  });

  describe('provider hook absent from release 1 (O-05-3 / J-C10)', () => {
    it('lists CeremonyReleaseGuard first and binds no admitted row', () => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, AuthHookController) as unknown[];
      expect(guards[0]).toBe(CeremonyReleaseGuard);
      const guard = new CeremonyReleaseGuard(new Reflector());
      const ctx = {
        getHandler: () => AuthHookController.prototype.recordLoginAttempt,
        getClass: () => AuthHookController,
      } as unknown as ExecutionContext;
      expect(() => guard.canActivate(ctx)).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    });

    it('a reported failure never calls checkAndLockAccount', async () => {
      const security = {
        recordLoginAttempt: jest.fn().mockResolvedValue(undefined),
        checkAndLockAccount: jest.fn(),
      };
      const c = new AuthHookController(security as unknown as SecurityService);
      await c.recordLoginAttempt({ user_id: 'u', success: false });
      expect(security.checkAndLockAccount).not.toHaveBeenCalled();
    });
  });
});
