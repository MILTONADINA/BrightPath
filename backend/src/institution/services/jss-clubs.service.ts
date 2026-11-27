import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  CreateClubDto,
  UpdateClubDto,
  LeaveClubDto,
  JoinClubDto,
} from '../dto/institution.dto';
import { resolveJssActorContext } from './jss-clubs-fk-guard';
import { JssClubMembershipService } from './jss-club-membership.service';
import {
  createScopedClub,
  deleteScopedClub,
  listScopedClubMemberships,
  updateScopedClub,
} from './jss-club-scope-operations.helper';
import {
  listJssClubsPage,
  listSubjectPathwaysPage,
} from './jss-directory-pages.helper';

@Injectable()
export class JssClubsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: JssClubMembershipService,
  ) {}

  async getClubs(
    userId: string,
    category?: string,
    page = 1,
    limit = 100,
    search?: string,
    scope?: ActorOrganizationScope,
  ) {
    const actor = await resolveJssActorContext(this.prisma, userId, scope, [
      'admin',
      'principal',
      'teacher',
      'student',
    ]);

    return listJssClubsPage(
      this.prisma,
      actor.tenantId,
      category,
      page,
      limit,
      actor.scope,
      search,
    );
  }

  async getClubMemberships(
    userId: string,
    clubId?: string,
    studentId?: string,
    scope?: ActorOrganizationScope,
  ) {
    return listScopedClubMemberships(
      this.prisma,
      userId,
      clubId,
      studentId,
      scope,
    );
  }

  joinClub(userId: string, data: JoinClubDto, scope?: ActorOrganizationScope) {
    return this.membership.joinClub(userId, data, scope);
  }

  async createClub(
    userId: string,
    data: CreateClubDto,
    scope?: ActorOrganizationScope,
  ) {
    return createScopedClub(this.prisma, userId, data, scope);
  }

  async updateClub(
    userId: string,
    clubId: string,
    data: UpdateClubDto,
    scope?: ActorOrganizationScope,
  ) {
    return updateScopedClub(this.prisma, userId, clubId, data, scope);
  }

  async deleteClub(
    userId: string,
    clubId: string,
    scope?: ActorOrganizationScope,
  ) {
    return deleteScopedClub(this.prisma, userId, clubId, scope);
  }

  leaveClub(
    userId: string,
    data: LeaveClubDto,
    scope?: ActorOrganizationScope,
  ) {
    return this.membership.leaveClub(userId, data, scope);
  }

  async getSubjectPathways(
    userId: string,
    page = 1,
    limit = 100,
    scope?: ActorOrganizationScope,
  ) {
    const actor = await resolveJssActorContext(this.prisma, userId, scope, [
      'admin',
      'principal',
      'teacher',
      'student',
    ]);
    return listSubjectPathwaysPage(
      this.prisma,
      actor.tenantId,
      page,
      limit,
      actor.scope,
    );
  }
}
