import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActivitiesHousesService } from './activities-houses.service';
import type { HouseCreateInput } from './activities-houses-write.helper';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { ActivitiesSportsService } from './activities-sports.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

@Injectable()
export class ActivitiesSportsFacadeService {
  constructor(
    private readonly housesService: ActivitiesHousesService,
    private readonly housePointsService: ActivitiesHousePointsService,
    private readonly sportsService: ActivitiesSportsService,
  ) {}

  // ── Houses ───────────────────────────────────────────────────────────
  findHouses(
    tenantId: string,
    organizationId: string | undefined,
    actorUserId: string,
  ) {
    return this.housesService.findHouses(tenantId, organizationId, actorUserId);
  }

  createHouse(data: HouseCreateInput) {
    return this.housesService.createHouse(data);
  }

  updateHouse(
    id: string,
    tenantId: string,
    data: Prisma.housesUncheckedUpdateInput,
    actorUserId: string,
  ) {
    return this.housesService.updateHouse(id, tenantId, data, actorUserId);
  }

  assignStudentToHouse(data: {
    studentId: string;
    houseId: string;
    academicYearId: string;
    tenantId: string;
    actorUserId: string;
  }) {
    return this.housesService.assignStudentToHouse(data);
  }

  awardHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.housePointsService.awardHousePoints(data);
  }

  deductHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.housePointsService.deductHousePoints(data);
  }

  getHousePointsLeaderboard(
    tenantId: string,
    actorUserId: string,
    academicYearId?: string,
  ) {
    return this.housePointsService.getHousePointsLeaderboard(
      tenantId,
      actorUserId,
      academicYearId,
    );
  }

  getHousePointsHistory(
    houseId: string,
    tenantId: string,
    actorUserId: string,
  ) {
    return this.housePointsService.getHousePointsHistory(
      houseId,
      tenantId,
      actorUserId,
    );
  }

  // ── Sports ───────────────────────────────────────────────────────────
  getSportsStats(tenantId: string, ...scope: [ActorOrganizationScope?]) {
    return this.sportsService.getSportsStats(tenantId, ...scope);
  }

  getSportsTeams(tenantId: string, ...scope: [ActorOrganizationScope?]) {
    return this.sportsService.getSportsTeams(tenantId, ...scope);
  }

  createSportsTeam(
    tenantId: string,
    data: { name: string; sport: string; category?: string; coach_id?: string },
  ) {
    return this.sportsService.createSportsTeam(tenantId, data);
  }

  getSportsEvents(
    tenantId: string,
    options?: { upcoming?: boolean; limit?: number },
  ) {
    return this.sportsService.getSportsEvents(tenantId, options);
  }

  createSportsEvent(
    tenantId: string,
    data: {
      name: string;
      sport: string;
      opponent?: string;
      location?: string;
      event_date: string;
      notes?: string;
    },
  ) {
    return this.sportsService.createSportsEvent(tenantId, data);
  }

  updateSportsEvent(
    id: string,
    tenantId: string,
    data: { result?: string; score?: string },
  ) {
    return this.sportsService.updateSportsEvent(id, tenantId, data);
  }
}
