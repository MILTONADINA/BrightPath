import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { keysetPage } from './tertiary-db.helper';
import {
  CEREMONY_READ_SELECT,
  INVITATION_READ_SELECT,
  ceremonyReadView,
  invitationReadView,
} from './tertiary-graduation-read.helper';
import {
  readAwardPage,
  readCertificatePage,
  readClearancePage,
  readRegistrationPage,
} from './tertiary-graduation-read-query.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';
import type {
  TertiaryGraduationAwardListQueryDto,
  TertiaryGraduationAwardPageDto,
  TertiaryGraduationCeremonyListQueryDto,
  TertiaryGraduationCeremonyPageDto,
  TertiaryGraduationCertificateListQueryDto,
  TertiaryGraduationCertificatePageDto,
  TertiaryGraduationClearanceListQueryDto,
  TertiaryGraduationClearancePageDto,
  TertiaryGraduationInvitationListQueryDto,
  TertiaryGraduationInvitationPageDto,
  TertiaryGraduationRegistrationListQueryDto,
  TertiaryGraduationRegistrationPageDto,
} from './dto/tertiary-graduation-read.dto';

/**
 * Staff reads of the graduation lane (feature 84, FR-010 to FR-016, US-84.9,
 * US-84.10). Award, clearance, ceremony, registration, certificate and
 * invitation are SEPARATE keyset pages (default 25, at most 100): nothing here
 * derives one merged graduation status, a clearance never carries an earned
 * result, a registration never implies attendance, and a certificate list
 * never carries bytes, signature or a public validity verdict (that is the
 * public-minimum verification operation's job).
 *
 * Every read first resolves the school leaf inside the caller's own role scope
 * (ADR-006; a wrong school answers the opaque not-found), then predicates
 * tenant_id AND organization_id AND the resource on every Prisma query.
 */
@Injectable()
export class TertiaryGraduationReadService {
  constructor(private readonly prisma: PrismaService) {}

  async awards(
    actor: TertiaryActor,
    query: TertiaryGraduationAwardListQueryDto,
  ): Promise<TertiaryGraduationAwardPageDto> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    return readAwardPage(this.prisma, ctx, query);
  }

  async clearances(
    actor: TertiaryActor,
    query: TertiaryGraduationClearanceListQueryDto,
  ): Promise<TertiaryGraduationClearancePageDto> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    return readClearancePage(this.prisma, ctx, query);
  }

  /** Published versions by default; superseded history only when asked for. */
  async ceremonies(
    actor: TertiaryActor,
    query: TertiaryGraduationCeremonyListQueryDto,
  ): Promise<TertiaryGraduationCeremonyPageDto> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const page = await keysetPage(
      (window) =>
        this.prisma.tertiary_ceremonies.findMany({
          where: {
            ...scopeWhere(ctx),
            status: query.status ?? 'published',
            ...(query.ceremony_key ? { ceremony_key: query.ceremony_key } : {}),
          },
          select: CEREMONY_READ_SELECT,
          ...window,
          take: window.take,
        }),
      query.limit,
      query.after,
    );
    return {
      data: page.data.map(ceremonyReadView),
      next_cursor: page.next_cursor,
    };
  }

  /**
   * Registrations of one ceremony with their retained events and attendance
   * versions (corrections append; nothing is overwritten). The ceremony must
   * exist in the resolved school, otherwise the same opaque not-found.
   */
  async registrations(
    actor: TertiaryActor,
    ceremonyId: string,
    query: TertiaryGraduationRegistrationListQueryDto,
  ): Promise<TertiaryGraduationRegistrationPageDto> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const ceremony = await this.prisma.tertiary_ceremonies.findFirst({
      where: { id: ceremonyId, ...scopeWhere(ctx) },
      select: { id: true },
    });
    if (!ceremony) throw tertiaryNotFound('Ceremony');
    return readRegistrationPage(this.prisma, ctx, ceremony.id, query);
  }

  async certificates(
    actor: TertiaryActor,
    query: TertiaryGraduationCertificateListQueryDto,
  ): Promise<TertiaryGraduationCertificatePageDto> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    return readCertificatePage(this.prisma, ctx, query);
  }

  /** Invitation state only: no recipient reference, no contact detail. */
  async invitations(
    actor: TertiaryActor,
    query: TertiaryGraduationInvitationListQueryDto,
  ): Promise<TertiaryGraduationInvitationPageDto> {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const page = await keysetPage(
      (window) =>
        this.prisma.tertiary_alumni_invitations.findMany({
          where: {
            ...scopeWhere(ctx),
            ...(query.award_id ? { award_id: query.award_id } : {}),
            ...(query.state ? { state: query.state } : {}),
          },
          select: INVITATION_READ_SELECT,
          ...window,
          take: window.take,
        }),
      query.limit,
      query.after,
      ['state'],
    );
    return {
      data: page.data.map(invitationReadView),
      next_cursor: page.next_cursor,
    };
  }
}
