import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  DraftChoicesQueryDto,
  OfferingChoicesQueryDto,
  StaffChoiceDto,
  StaffChoicePageDto,
  StaffChoicesQueryDto,
} from './dto/tertiary-staff-choices.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  courseDraftChoices,
  draftChoices,
  programmeDraftChoices,
} from './university-draft-choices.helper';
import { offeringChoices } from './university-offering-choices.helper';

type Leaf = { tenant_id: string; organization_id: string };

/** Feature 88: what the catalogue and offering screens pick from. Reads only. */
@Injectable()
export class UniversityStaffChoicesService {
  constructor(private readonly prisma: PrismaService) {}

  drafts(context: UniversityAuthorizationContext, query: DraftChoicesQueryDto) {
    return this.page(context, query, (tx, leaf) =>
      draftChoices(tx, leaf, context.userId, query.kind),
    );
  }

  /** Everything that can enter a catalogue; courses and programmes together. */
  publishable(
    context: UniversityAuthorizationContext,
    query: StaffChoicesQueryDto,
  ) {
    return this.page(
      context,
      query,
      async (tx, leaf) => [
        ...(await courseDraftChoices(tx, leaf, context.userId)),
        ...(await programmeDraftChoices(tx, leaf, context.userId)),
      ],
      (choice) => `${choice.kind}:${choice.id}`,
    );
  }

  offering(
    context: UniversityAuthorizationContext,
    query: OfferingChoicesQueryDto,
  ) {
    return this.page(context, query, (tx, leaf) =>
      offeringChoices(
        tx,
        leaf,
        context.userId,
        query.kind,
        query.programme_key,
      ),
    );
  }

  private async page(
    context: UniversityAuthorizationContext,
    query: StaffChoicesQueryDto,
    read: (
      tx: Prisma.TransactionClient,
      leaf: Leaf,
    ) => Promise<StaffChoiceDto[]>,
    keyOf: (choice: StaffChoiceDto) => string = (choice) => choice.id,
  ): Promise<StaffChoicePageDto> {
    const { organization_id, cursor, limit = 50 } = query;
    if (!scopeCoversOrganization(context.organizationScope, organization_id))
      throw new ForbiddenException({
        code: 'STAFF_CHOICES_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    const all = await this.prisma.$transaction(
      (tx) => read(tx, { tenant_id: context.tenantId, organization_id }),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const rest = all
      .map((choice) => ({ key: keyOf(choice), choice }))
      .filter(({ key }) => cursor === undefined || key > cursor)
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    const page = rest.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      data: page.map(({ choice }) => choice),
      next_cursor: rest.length > limit ? page[page.length - 1].key : null,
    };
  }
}
