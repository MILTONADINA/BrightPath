/**
 * US-15.5: keep one authoritative version of announcements and messages.
 * Covers BP-BLUEPRINT-0282-R04-AC-001 (caller parent list / uploaded recipient
 * role / priority flag cannot expand the audience or gain emergency
 * authority), BP-BLUEPRINT-0285-R01-AC-001 (estimate vs exclusions vs
 * committed recipients; a CSV count is never trusted) and the request-shape
 * half of BP-MESSAGE-EDIT-AC-001 / BP-MESSAGE-RETRACT-AC-001.
 */
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  DurableProcessPublishAnnouncementDto,
  DurableProcessCorrectAnnouncementDto,
} from './dto/announcement-versions.dto';
import {
  DurableProcessEditMessageDto,
  DurableProcessRetractMessageDto,
} from '../../messages/message-versions/dto/message-versions.dto';
import {
  deriveAnnouncementAudience,
  summarizeAudienceMaterialization,
} from './announcement-version-content.helper';
import {
  DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS,
  DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES as CAP,
  assertDurableCommsOperationAdmitted,
} from '../../common/capabilities/durable-process-release-comms.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';

/** Same options as the global ValidationPipe in app-setup.ts. */
async function errorsFor<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
) {
  const instance = plainToInstance(cls, body);
  return validate(instance, { whitelist: true, forbidNonWhitelisted: true });
}

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-000000000a01';
const AUTHOR = '00000000-0000-4000-8000-000000000b01';
const CLASS_ID = '00000000-0000-4000-8000-000000000f01';
const basePublish = {
  title: 'Trip',
  content: 'Trip on Monday',
  audience_ref: 'parents',
  effective_at: '2026-11-13T07:00:00.000Z',
  intent_id: '00000000-0000-4000-8000-000000000d01',
};

describe('US-15.5 one authoritative version of announcements and messages', () => {
  it('announcements and message edit/retract are not admitted by any profile (LB-07-COMMS)', () => {
    expect(DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS.size).toBe(0);
    for (const op of [
      CAP.ANNOUNCEMENT_PUBLISH,
      CAP.ANNOUNCEMENT_CORRECT,
      CAP.ANNOUNCEMENT_WITHDRAW,
      CAP.MESSAGE_EDIT,
      CAP.MESSAGE_RETRACT,
    ]) {
      expect(() => assertDurableCommsOperationAdmitted(op)).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    }
  });

  describe('caller-supplied audience expansion is rejected', () => {
    it.each([
      ['parent list', { parent_ids: ['00000000-0000-4000-8000-000000000999'] }],
      ['uploaded recipient role', { recipient_role: 'all_parents_and_staff' }],
      ['priority flag', { priority: 'emergency' }],
      ['CSV recipient count', { recipient_count: 4000 }],
    ])('a %s is refused by the request contract', async (_label, extra) => {
      const errors = await errorsFor(DurableProcessPublishAnnouncementDto, {
        ...basePublish,
        ...extra,
      });
      expect(
        errors.map((e) => e.constraints?.whitelistValidation).filter(Boolean),
      ).toHaveLength(1);
    });

    it('a correction cannot change the audience', async () => {
      const errors = await errorsFor(DurableProcessCorrectAnnouncementDto, {
        content: 'x',
        base_version: 1,
        intent_id: basePublish.intent_id,
        audience_ref: 'all',
      });
      expect(errors).toHaveLength(1);
    });

    it('a plain request with a server-understood audience is accepted', async () => {
      expect(
        await errorsFor(DurableProcessPublishAnnouncementDto, basePublish),
      ).toHaveLength(0);
    });
  });

  describe('server-derived audience', () => {
    const prisma = (classRow: unknown) =>
      ({
        profiles: {
          findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
        },
        organizations: { findMany: jest.fn().mockResolvedValue([{ id: ORG }]) },
        classes: { findFirst: jest.fn().mockResolvedValue(classRow) },
      }) as never;
    const rows = [{ role: 'teacher', organization_id: ORG }];

    it('binds the school from the author scope, not from the request', async () => {
      const derived = await deriveAnnouncementAudience(
        prisma(null),
        TENANT,
        AUTHOR,
        rows,
        'parents',
        undefined,
      );
      expect(derived).toEqual({
        organizationId: ORG,
        audienceRef: 'parents',
        classId: null,
      });
    });

    it('a class message binds the current class of that exact tenant and school', async () => {
      const p = prisma({ id: CLASS_ID });
      const derived = await deriveAnnouncementAudience(
        p,
        TENANT,
        AUTHOR,
        rows,
        'class',
        CLASS_ID,
      );
      expect(derived.classId).toBe(CLASS_ID);
      expect(
        (p as unknown as { classes: { findFirst: jest.Mock } }).classes
          .findFirst,
      ).toHaveBeenCalledWith({
        where: { id: CLASS_ID, tenant_id: TENANT, organization_id: ORG },
        select: { id: true },
      });
    });

    it('a class outside the derived school is refused', async () => {
      await expect(
        deriveAnnouncementAudience(
          prisma(null),
          TENANT,
          AUTHOR,
          rows,
          'class',
          CLASS_ID,
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.ANNOUNCEMENT_AUDIENCE_INVALID,
      });
    });

    it('an author with no authorizing row cannot derive any audience', async () => {
      await expect(
        deriveAnnouncementAudience(
          prisma(null),
          TENANT,
          AUTHOR,
          [],
          'parents',
          undefined,
        ),
      ).rejects.toBeDefined();
    });
  });

  describe('materialization distinguishes estimate, exclusions and committed recipients', () => {
    it('nothing committed is NOT_MATERIALIZED, even with an estimate', () => {
      expect(
        summarizeAudienceMaterialization({
          estimated: 120,
          committed: 0,
          excluded: 0,
          materialization_complete: false,
        }),
      ).toEqual({
        estimated: 120,
        committed: 0,
        excluded: 0,
        status: 'NOT_MATERIALIZED',
      });
    });

    it('a partial send is PARTIAL and keeps the counts separate', () => {
      expect(
        summarizeAudienceMaterialization({
          estimated: 120,
          committed: 40,
          excluded: 3,
          materialization_complete: false,
        }),
      ).toEqual({
        estimated: 120,
        committed: 40,
        excluded: 3,
        status: 'PARTIAL',
      });
    });

    it('complete only when the server says so, never inferred from counts', () => {
      expect(
        summarizeAudienceMaterialization({
          estimated: 40,
          committed: 40,
          excluded: 0,
          materialization_complete: false,
        }).status,
      ).toBe('PARTIAL');
      expect(
        summarizeAudienceMaterialization({
          estimated: null,
          committed: 38,
          excluded: 2,
          materialization_complete: true,
        }).status,
      ).toBe('COMPLETE');
    });
  });

  describe('message request shapes', () => {
    it('an edit cannot add recipients or replace attachments', async () => {
      const base = {
        body: 'x',
        base_version: 1,
        intent_id: basePublish.intent_id,
      };
      expect(await errorsFor(DurableProcessEditMessageDto, base)).toHaveLength(
        0,
      );
      for (const extra of [
        { participant_ids: ['00000000-0000-4000-8000-000000000999'] },
        { recipient_ids: ['00000000-0000-4000-8000-000000000999'] },
        { attachments: [{ file_id: 'new' }] },
      ]) {
        expect(
          await errorsFor(DurableProcessEditMessageDto, { ...base, ...extra }),
        ).toHaveLength(1);
      }
    });

    it('an edit must state its base version', async () => {
      const errors = await errorsFor(DurableProcessEditMessageDto, {
        body: 'x',
        intent_id: basePublish.intent_id,
      });
      expect(errors.some((e) => e.property === 'base_version')).toBe(true);
    });

    it("a retraction cannot cancel a provider send or target another participant's copy", async () => {
      for (const extra of [
        { cancel_provider_send: true },
        { participant_id: AUTHOR },
      ]) {
        expect(
          await errorsFor(DurableProcessRetractMessageDto, {
            intent_id: basePublish.intent_id,
            ...extra,
          }),
        ).toHaveLength(1);
      }
    });
  });
});
