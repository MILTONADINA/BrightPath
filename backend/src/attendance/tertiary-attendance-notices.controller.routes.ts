import type { RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAttendanceDecisionPageQueryDto } from './dto/tertiary-attendance-decisions.dto';
import { resolveTertiaryActor } from './tertiary-attendance-decisions.helper';
import { TertiaryNoticesService } from './tertiary-notices.service';
import { TertiaryExcusesService } from './tertiary-excuses.service';
import * as noticeDtos from './dto/tertiary-notices.dto';
import * as excuseDtos from './dto/tertiary-excuses.dto';

/** Handler bodies of TertiaryAttendanceNoticesController, moved unchanged apart from the receiver. */
export async function issueNotice(
  notices: TertiaryNoticesService,
  prisma: PrismaService,
  req: RoleScopedRequest,
  dto: noticeDtos.TertiaryIssueNoticeDto,
) {
  return notices.issue(await resolveTertiaryActor(prisma, req), dto);
}

export async function withdrawNotice(
  notices: TertiaryNoticesService,
  prisma: PrismaService,
  req: RoleScopedRequest,
  id: string,
  dto: noticeDtos.TertiaryWithdrawNoticeDto,
) {
  return notices.withdraw(await resolveTertiaryActor(prisma, req), id, dto);
}

export async function deliveries(
  notices: TertiaryNoticesService,
  prisma: PrismaService,
  req: RoleScopedRequest,
  id: string,
  query: TertiaryAttendanceDecisionPageQueryDto,
) {
  return notices.deliveries(await resolveTertiaryActor(prisma, req), id, query);
}

export async function requestExcuse(
  excuses: TertiaryExcusesService,
  prisma: PrismaService,
  req: RoleScopedRequest,
  dto: excuseDtos.TertiaryRequestExcuseDto,
) {
  return excuses.request(await resolveTertiaryActor(prisma, req), dto);
}

export async function decideExcuse(
  excuses: TertiaryExcusesService,
  prisma: PrismaService,
  req: RoleScopedRequest,
  id: string,
  dto: excuseDtos.TertiaryDecideExcuseDto,
) {
  return excuses.decide(await resolveTertiaryActor(prisma, req), id, dto);
}

export async function excuseOutcome(
  excuses: TertiaryExcusesService,
  prisma: PrismaService,
  req: RoleScopedRequest,
  id: string,
) {
  return excuses.outcome(await resolveTertiaryActor(prisma, req), id);
}

export async function excuseEvidence(
  excuses: TertiaryExcusesService,
  prisma: PrismaService,
  req: RoleScopedRequest,
  id: string,
) {
  return excuses.evidence(await resolveTertiaryActor(prisma, req), id);
}
