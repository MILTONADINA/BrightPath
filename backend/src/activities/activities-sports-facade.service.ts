import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActivitiesHousesService } from './activities-houses.service';
import { ActivitiesSportsService } from './activities-sports.service';

@Injectable()
export class ActivitiesSportsFacadeService {
  constructor(
    private readonly housesService: ActivitiesHousesService,
    private readonly sportsService: ActivitiesSportsService,
  ) {}

  // ── Houses ───────────────────────────────────────────────────────────
  findHouses(tenantId: string) {
    return this.housesService.findHouses(tenantId);
  }

  createHouse(data: Prisma.housesUncheckedCreateInput) {
    return this.housesService.createHouse(data);
  }

  updateHouse(
    id: string,
    tenantId: string,
    data: Prisma.housesUncheckedUpdateInput,
  ) {
    return this.housesService.updateHouse(id, tenantId, data);
  }

  assignStudentToHouse(data: {
    studentId: string;
    houseId: string;
    academicYearId: string;
    tenantId: string;
  }) {
    return this.housesService.assignStudentToHouse(data);
  }

  awardHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.housesService.awardHousePoints(data);
  }

  deductHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.housesService.deductHousePoints(data);
  }

  getHousePointsLeaderboard(tenantId: string, academicYearId?: string) {
    return this.housesService.getHousePointsLeaderboard(
      tenantId,
      academicYearId,
    );
  }

  getHousePointsHistory(houseId: string, tenantId: string) {
    return this.housesService.getHousePointsHistory(houseId, tenantId);
  }

  // ── Sports ───────────────────────────────────────────────────────────
  getSportsStats(tenantId: string) {
    return this.sportsService.getSportsStats(tenantId);
  }

  getSportsTeams(tenantId: string) {
    return this.sportsService.getSportsTeams(tenantId);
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
