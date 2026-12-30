import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExamSessionDto } from './dto/exams.dto';
import { ExamsPrismaDouble } from './exams-cross-school.prisma-double.spec-helper';
import { ExamsSessionsService } from './exams-sessions.service';
import { EXAM_SESSION_WRITE_ROLES } from './exam-session-policy.roles';

const TENANT = 'tenant-1';
const GROUP = '00000000-0000-4000-8000-000000000099';
const LEAF = '00000000-0000-4000-8000-000000000001';
const ACTOR = 'exam-actor';

async function sessionWorld(role: string, organizationId: string | null) {
  const double = new ExamsPrismaDouble({
    organizations: [
      { id: GROUP, tenant_id: TENANT, type: 'group' },
      { id: LEAF, tenant_id: TENANT, type: 'school' },
    ],
    user_roles: [
      {
        user_id: ACTOR,
        tenant_id: TENANT,
        role,
        organization_id: organizationId,
      },
    ],
    academic_years: [{ id: 'year-1', tenant_id: TENANT }],
  });
  const module = await Test.createTestingModule({
    providers: [
      ExamsSessionsService,
      { provide: PrismaService, useValue: double.build() },
    ],
  }).compile();
  return { double, service: module.get(ExamsSessionsService) };
}

const dto = () =>
  Object.assign(new CreateExamSessionDto(), {
    name: 'Group-root regression',
    organization_id: GROUP,
    academic_year_id: 'year-1',
    start_date: '2026-06-01',
    end_date: '2026-06-30',
  });

// SEC-031 sweep / ADR-006: the ignored body selector must not hide a group
// returned by the shared actor resolver (which does not validate school type).
it.each(EXAM_SESSION_WRITE_ROLES)(
  '%s cannot create a session under a group returned by the actor resolver',
  async (role) => {
    const { double, service } = await sessionWorld(role, GROUP);
    await expect(service.createSession(dto(), TENANT, ACTOR)).rejects.toThrow(
      new NotFoundException('Organization not found'),
    );
    expect(double.tables.exam_sessions).toEqual([]);
    expect(double.writes).toEqual([]);
  },
);

it('also refuses a tenant-wide caller whose only organisation is a group', async () => {
  const { double, service } = await sessionWorld('admin', null);
  double.tables.organizations = double.tables.organizations.filter(
    (row) => row.id === GROUP,
  );
  await expect(service.createSession(dto(), TENANT, ACTOR)).rejects.toThrow(
    new NotFoundException('Organization not found'),
  );
  expect(double.tables.exam_sessions).toEqual([]);
  expect(double.writes).toEqual([]);
});

it('ignores the named body organisation and still files a legitimate caller under its leaf', async () => {
  const { double, service } = await sessionWorld('admin', LEAF);
  await expect(
    service.createSession(dto(), TENANT, ACTOR),
  ).resolves.toMatchObject({
    tenant_id: TENANT,
    organization_id: LEAF,
  });
  expect(double.writes).toEqual(['exam_sessions.create']);
});
