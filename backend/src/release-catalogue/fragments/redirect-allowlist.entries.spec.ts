/**
 * Feature 33 FR-032 (PENDING REGISTRATION BP-REDIRECT-ALLOWLIST-PUBLISH-001):
 * one row per redirect allowlist route, refused by the real admission guards
 * of a release-restricted runtime. AC-004.
 */
import { type INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { authenticationClassEntryFindings } from '../../common/release-operation-authentication-class.helper';
import { RedirectAllowlistLifecycleModule } from '../../common/security-content/redirect-allowlist-lifecycle.module';
import { PrismaService } from '../../prisma/prisma.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { REDIRECT_ALLOWLIST_CATALOGUE_ENTRIES } from './redirect-allowlist.entries';

const BASE = '/platform/redirect-allowlist';
const ID = '70000000-0000-4000-8000-000000000001';
const rows = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
  entry.binding.includes('/platform/redirect-allowlist/'),
);

describe('the redirect allowlist catalogue rows (PENDING REGISTRATION)', () => {
  it('AC-004 holds one valid row per route under the pending id', () => {
    expect(rows.map((row) => row.binding)).toEqual([
      'POST /api/v1/platform/redirect-allowlist/drafts',
      'POST /api/v1/platform/redirect-allowlist/drafts/:draftId/publish',
      'POST /api/v1/platform/redirect-allowlist/endings',
      'GET /api/v1/platform/redirect-allowlist/drafts',
      'GET /api/v1/platform/redirect-allowlist/versions',
      'GET /api/v1/platform/redirect-allowlist/in-force',
    ]);
    expect(rows).toEqual(REDIRECT_ALLOWLIST_CATALOGUE_ENTRIES);
    for (const row of rows) {
      expect(row.requirement_id).toBe('BP-REDIRECT-ALLOWLIST-PUBLISH-001');
      expect(row.deny_only).toBe(true);
      expect([
        ...validateCatalogueEntry(row),
        ...authenticationClassEntryFindings(row),
      ]).toEqual([]);
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          // Deny-only: refused even if a profile named the operation.
          admitted: new Set([row.catalogue_operation_id]),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });

  describe('in a release-restricted runtime', () => {
    let app: INestApplication;
    const db = jest.fn();
    const saved = process.env.NODE_ENV;

    beforeAll(async () => {
      const module = await Test.createTestingModule({
        imports: [RedirectAllowlistLifecycleModule],
        providers: [
          { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
          { provide: APP_FILTER, useClass: HttpExceptionFilter },
        ],
      })
        .overrideProvider(PrismaService)
        .useValue(new Proxy({}, { get: db }))
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .compile();
      app = module.createNestApplication({ logger: false });
      await app.init();
      db.mockClear();
      process.env.NODE_ENV = 'production';
    });
    afterAll(async () => {
      process.env.NODE_ENV = saved;
      await app.close();
    });

    it.each<['get' | 'post', string]>([
      ['post', `${BASE}/drafts`],
      ['post', `${BASE}/drafts/${ID}/publish`],
      ['post', `${BASE}/endings`],
      ['get', `${BASE}/drafts?surface=portal`],
      ['get', `${BASE}/versions?surface=portal`],
      ['get', `${BASE}/in-force?surface=portal`],
    ])('AC-004 refuses %s %s', async (verb, url) => {
      const response = await request(app.getHttpServer())[verb](url);
      expect(response.status).toBe(503);
      expect(db).not.toHaveBeenCalled();
    });
  });
});
