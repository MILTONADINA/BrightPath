import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClubDto, UpdateClubDto } from '../dto/institution.dto';
import {
  assertClubRecordInScope,
  assertPatronInClubScope,
  resolveClubCreateOrganization,
  resolveJssActorContext,
} from './jss-clubs-fk-guard';
import { createClubIdempotently } from './jss-clubs-create.helper';
import { deleteClubLocked } from './jss-clubs-delete.helper';

export async function listScopedClubMemberships(
  prisma: PrismaService,
  userId: string,
  clubId?: string,
  studentId?: string,
  suppliedScope?: ActorOrganizationScope,
) {
  const actor = await resolveJssActorContext(prisma, userId, suppliedScope, [
    'admin',
    'teacher',
    'student',
    'parent',
  ]);
  const where: Prisma.club_membershipsWhereInput = {
    tenant_id: actor.tenantId,
    ...(actor.scope.tenantWide
      ? {}
      : {
          AND: [
            {
              students: {
                is: { organization_id: { in: actor.scope.organizationIds } },
              },
            },
            {
              student_clubs: {
                is: {
                  OR: [
                    {
                      organization_id: {
                        in: actor.scope.organizationIds,
                      },
                    },
                    { organization_id: null },
                  ],
                },
              },
            },
          ],
        }),
  };
  if (clubId) where.club_id = clubId;
  if (studentId) where.student_id = studentId;
  return prisma.club_memberships.findMany({
    where,
    // Student/parent/teacher-visible identity projection; no medical,
    // financial, consent, contact, or government-id fields.
    select: {
      id: true,
      tenant_id: true,
      club_id: true,
      student_id: true,
      role: true,
      joined_date: true,
      left_date: true,
      is_active: true,
      created_at: true,
      student_clubs: { select: { id: true, name: true, category: true } },
      students: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
          profiles: {
            select: { id: true, full_name: true, avatar_url: true },
          },
        },
      },
    },
    take: 100,
  });
}

export async function createScopedClub(
  prisma: PrismaService,
  userId: string,
  data: CreateClubDto,
  suppliedScope?: ActorOrganizationScope,
) {
  const actor = await resolveJssActorContext(prisma, userId, suppliedScope, [
    'admin',
    'principal',
    'teacher',
  ]);
  const organizationId = resolveClubCreateOrganization(
    actor.scope,
    actor.profileOrganizationId,
  );
  await assertPatronInClubScope(
    prisma,
    actor.tenantId,
    data.patron_id,
    organizationId,
    actor.scope,
  );
  return createClubIdempotently(prisma, actor.tenantId, organizationId, data);
}

export async function updateScopedClub(
  prisma: PrismaService,
  userId: string,
  clubId: string,
  data: UpdateClubDto,
  suppliedScope?: ActorOrganizationScope,
) {
  const actor = await resolveJssActorContext(prisma, userId, suppliedScope, [
    'admin',
    'teacher',
  ]);
  const club = await prisma.student_clubs.findFirst({
    where: { id: clubId, tenant_id: actor.tenantId },
    select: { id: true, organization_id: true },
  });
  if (!club) throw new NotFoundException('Club not found');
  assertClubRecordInScope(actor.scope, club.organization_id);
  await assertPatronInClubScope(
    prisma,
    actor.tenantId,
    data.patron_id,
    club.organization_id,
    actor.scope,
  );
  return prisma.student_clubs.update({
    where: { id: clubId, tenant_id: actor.tenantId },
    data: {
      name: data.name,
      category: data.category,
      description: data.description,
      patron_id: data.patron_id,
      meeting_schedule: data.meeting_schedule,
      meeting_location: data.meeting_location,
      max_members: data.max_members,
      requirements: data.requirements,
      is_active: data.is_active,
      updated_at: new Date(),
    },
  });
}

export async function deleteScopedClub(
  prisma: PrismaService,
  userId: string,
  clubId: string,
  suppliedScope?: ActorOrganizationScope,
) {
  const actor = await resolveJssActorContext(prisma, userId, suppliedScope, [
    'admin',
    'teacher',
  ]);
  const club = await prisma.student_clubs.findFirst({
    where: { id: clubId, tenant_id: actor.tenantId },
    select: { id: true, organization_id: true },
  });
  if (!club) throw new NotFoundException('Club not found');
  assertClubRecordInScope(actor.scope, club.organization_id);
  return deleteClubLocked(prisma, clubId, actor.tenantId);
}
