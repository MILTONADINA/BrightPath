import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { publishLibraryFinePolicy } from './library-fine-policy.helper';
import { assessLibraryFine } from './library-fine-assess.helper';
import {
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
} from './library-fine-appeal.helper';
import {
  AssessFineDto,
  DecideFineAppealDto,
  FileFineAppealDto,
  PublishFinePolicyDto,
} from './dto/library-fine-appeal.dto';

/**
 * US-23.8 / FR-014 / FR-015. Fine policy publication, assessment under that
 * policy, and appeals. The transaction rules live in the helpers.
 */
@Injectable()
export class LibraryFineAppealsService {
  constructor(private prisma: PrismaService) {}

  publishPolicy(
    data: PublishFinePolicyDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return publishLibraryFinePolicy(this.prisma, {
      tenantId,
      actorUserId,
      organizationId: data.organization_id,
      currency: data.currency,
      maxAmountPerSource: data.max_amount_per_source,
      appealWindowDays: data.appeal_window_days,
      lateAppealRule: data.late_appeal_rule,
      intentId: data.intent_id,
    });
  }

  assess(data: AssessFineDto, tenantId: string, actorUserId: string) {
    return assessLibraryFine(this.prisma, {
      tenantId,
      actorUserId,
      loanId: data.loan_id,
      lossId: data.loss_id,
      amount: data.amount,
      currency: data.currency,
      intentId: data.intent_id,
    });
  }

  fileAppeal(
    fineId: string,
    data: FileFineAppealDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return fileLibraryFineAppeal(this.prisma, {
      tenantId,
      actorUserId,
      fineId,
      reason: data.reason,
      intentId: data.intent_id,
    });
  }

  decideAppeal(
    appealId: string,
    data: DecideFineAppealDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return decideLibraryFineAppeal(this.prisma, {
      tenantId,
      actorUserId,
      appealId,
      outcome: data.outcome,
      reason: data.reason,
      intentId: data.intent_id,
    });
  }
}
