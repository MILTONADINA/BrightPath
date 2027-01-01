import { type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { requestSnapshotReads } from '../../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsReadsController } from '../lms-reads.controller';
import { LmsReadsService } from '../lms-reads.service';
import { LmsMaterialContentController } from '../lms-material-content.controller';
import { LmsMaterialContentService } from '../lms-material-content.service';
import { LmsMaterialDraftService } from '../lms-material-draft.service';
import {
  PERSON,
  SCHOOL,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';

const id = '40000000-0000-4000-8000-000000000001';
const rows = (...items: object[]) => ({ findMany: async () => items });
const grant = {
  id: 'grant',
  material_id: id,
  organization_id: SCHOOL,
  student_id: 'child',
  guardian_user_id: PERSON,
  purpose: 'learning_content',
  projection: 'content',
  revoked_at: null,
};

it.each(['/lms/materials', `/lms/materials/${id}/content`])(
  'FR-003 %s never returns publication two on approval one',
  async (path) => {
    const snapshot = requestSnapshotReads({
      tenantId: TENANT,
      organizationId: SCHOOL,
      roles: [{ role: 'parent', tenant_id: TENANT, organization_id: SCHOOL }],
    });
    let approved = 1;
    let version = 1;
    let interleave = false;
    const read = ({ where }: { where: object }) => {
      if (interleave) version = 2;
      const condition = JSON.stringify(where);
      if (
        condition.includes('publication_version_no') &&
        (!condition.includes(`"publication_version_no":${version}`) ||
          !condition.includes(SCHOOL))
      )
        return null;
      return {
        id,
        organization_id: SCHOOL,
        publication_version_no: version,
        title: `publication ${version}`,
        file_url: `file-${version}`,
        created_at: new Date(),
        updated_at: new Date(),
      };
    };
    const db = {
      ...snapshot,
      $queryRaw: async (q: { text?: string }) =>
        q.text
          ? snapshot.$queryRaw()
          : approved === version
            ? [
                {
                  id: grant.id,
                  publication_version: approved,
                  projection: 'content',
                  state: 'approved',
                  verified: true,
                  held: false,
                  in_window: true,
                },
              ]
            : [],
      lms_capability_profile: rows({
        organization_id: SCHOOL,
        capability: 'materials',
        enabled: true,
        outcome_id: 'materials',
      }),
      student_guardians: rows({ student_id: 'child' }),
      lms_material_guardian_grants: rows(grant),
      course_materials: {
        findMany: async (args: { select?: object; where: object }) =>
          args.select
            ? [
                {
                  id,
                  organization_id: SCHOOL,
                  class_id: 'class',
                  course_id: null,
                },
              ]
            : [read(args)].filter(Boolean),
        findFirst: async (args: { where: object }) => read(args),
      },
      student_enrollments: rows({ class_sections: { class_id: 'class' } }),
      student_course_enrollments: rows(),
      $transaction: jest.fn((fn: (tx: object) => Promise<unknown>) => fn(db)),
    };
    const mod = await Test.createTestingModule({
      controllers: [LmsReadsController, LmsMaterialContentController],
      providers: [
        LmsReadsService,
        LmsMaterialContentService,
        { provide: LmsMaterialDraftService, useValue: {} },
        { provide: PrismaService, useValue: db },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          Object.assign(ctx.switchToHttp().getRequest<object>(), {
            user: { sub: PERSON, tenant_id: TENANT },
          });
          return true;
        },
      })
      .compile();
    const app = mod.createNestApplication({ logger: false });
    await app.init();
    try {
      const get = () => request(app.getHttpServer() as Server).get(path);
      expect((await get().expect(200)).text).toContain('publication 1');
      interleave = true;
      const response = await get();
      expect(response.text).not.toContain('publication 2');
      expect(response.status).toBe(path.endsWith('content') ? 404 : 200);
      expect(db.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({ isolationLevel: 'RepeatableRead' }),
      );
      approved = 2;
      expect((await get().expect(200)).text).toContain('publication 2');
    } finally {
      await app.close();
    }
  },
);
