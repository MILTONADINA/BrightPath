import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import type { PurposeElevationRuntime } from '../auth/web-credentials/purpose-elevation.helper';
import { recheck } from './option-authority.helper';
import { once, released } from './option-intent.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { SUBJECT_CATALOGUE_APPROVER_FAMILY } from './subject-catalogue.ports';
import type { SchoolCapabilityRequest as Request } from '../auth/role-grants/school-capability.guard';
import type {
  DraftOption,
  OptionsQuery,
  OptionRef,
  SelectOption,
  PublishOption,
} from './options.dto';
import { scope, browse, loadGroup } from './options-read.helper';
import {
  base,
  writeDraft,
  validateCatalogue,
  refuseCoreSubjects,
} from './option-draft.helper';
import { checkSelection, confirm, withdraw } from './option-enrolment.helper';

// Read committed with the school lock taken first: each later statement sees
// what committed during the wait, which a serializable snapshot would not.
const committed = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
};

@Injectable()
export class OptionsService {
  constructor(
    private readonly db: PrismaService,
    private readonly approvers: NamedApproverService,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null = null,
  ) {}
  list(req: Request, q: OptionsQuery, own = false) {
    return browse(this.db, req, q, own);
  }
  draft(req: Request, d: DraftOption) {
    const s = scope(req, d.organizationId, true);
    return this.db
      .$transaction(async (tx) => {
        await recheck(tx, s, req, this.runtime);
        return once(tx, s, 'draft', d, () => writeDraft(tx, s, d));
      }, committed)
      .catch(released);
  }
  publish(req: Request, d: PublishOption) {
    const s = scope(req, d.organizationId, true);
    return this.db
      .$transaction(async (tx) => {
        await recheck(tx, s, req, this.runtime);
        return once(tx, s, 'publish', d, async () => {
          const group = await loadGroup(tx, s, d.id, true);
          if (!group.drafted_by || group.drafted_by === s.actor)
            throw new ForbiddenException('SELF_PUBLICATION');
          if (
            !(await this.approvers.isNamedApprover(
              s.school,
              SUBJECT_CATALOGUE_APPROVER_FAMILY,
              s.actor,
              tx,
            ))
          )
            throw new ForbiddenException('INVITE_AND_NAME_APPROVER');
          if (
            group.base_version !==
            (await base(
              tx,
              s,
              group.name,
              group.year_id,
              group.grade_id,
              group.program_id,
              d.id,
            ))
          )
            throw new ConflictException('STALE_DRAFT');
          await validateCatalogue(tx, s, group);
          await refuseCoreSubjects(tx, s, group.subjects, {
            gradeLevelId: group.grade_id,
            programId: group.program_id,
          });
          await tx.$executeRaw`insert into school_option_publications(tenant_id,organization_id,draft_id,drafted_by,published_by,reason) values (${s.tenant}::uuid,${s.school}::uuid,${d.id}::uuid,${group.drafted_by}::uuid,${s.actor}::uuid,${d.reason})`;
          return { id: d.id };
        });
      }, committed)
      .catch(released);
  }
  select(req: Request, d: SelectOption, own: boolean) {
    const s = scope(req, d.organizationId, false, own);
    return this.db
      .$transaction(async (tx) => {
        await recheck(tx, s, req, this.runtime);
        return once(tx, s, own ? 'propose' : 'select', d, async () => {
          await checkSelection(tx, s, d);
          const inserted =
            await tx.$executeRaw`insert into school_option_selections(id,tenant_id,organization_id,draft_id,student_id,submitted_by) values (${d.id}::uuid,${s.tenant}::uuid,${s.school}::uuid,${d.groupId}::uuid,${d.studentId}::uuid,${s.actor}::uuid) on conflict do nothing`;
          if (!inserted)
            throw new ConflictException('SELECTION_ALREADY_RECORDED');
          if (d.subjects.length)
            await tx.$executeRaw`insert into school_option_choices(tenant_id,organization_id,selection_id,draft_id,subject_code) values ${Prisma.join(d.subjects.map((code) => Prisma.sql`(${s.tenant}::uuid,${s.school}::uuid,${d.id}::uuid,${d.groupId}::uuid,${code})`))}`;
          if (!own) await confirm(tx, s, d);
          return { id: d.id };
        });
      }, committed)
      .catch(released);
  }
  transition(req: Request, d: OptionRef, end: boolean) {
    const s = scope(req, d.organizationId);
    return this.db
      .$transaction(async (tx) => {
        await recheck(tx, s, req, this.runtime);
        return once(tx, s, end ? 'withdraw' : 'confirm', d, async () => {
          const [row] = await tx.$queryRaw<
            {
              student_id: string;
              draft_id: string;
              confirmed_at: Date | null;
              submitted_by: string;
              withdrawn_at: Date | null;
            }[]
          >`select student_id,draft_id,confirmed_at,submitted_by,withdrawn_at from school_option_selections where ${s.where} and id=${d.id}::uuid for update`;
          if (!row) throw new NotFoundException();
          if (row.withdrawn_at && !end)
            throw new ConflictException('WITHDRAWN');
          if (end && !row.withdrawn_at)
            await withdraw(tx, s, d.id, row.student_id, !!row.confirmed_at);
          if (!end && !row.confirmed_at) {
            if (row.submitted_by === s.actor)
              throw new ForbiddenException('SELF_CONFIRMATION');
            const choices = await tx.$queryRaw<
              { subject_code: string }[]
            >`select subject_code from school_option_choices where ${s.where} and selection_id=${d.id}::uuid`;
            const selection = {
              ...d,
              groupId: row.draft_id,
              studentId: row.student_id,
              subjects: choices.map((r) => r.subject_code),
            };
            await checkSelection(tx, s, selection);
            await confirm(tx, s, selection);
          }
          return { id: d.id };
        });
      }, committed)
      .catch(released);
  }
}
