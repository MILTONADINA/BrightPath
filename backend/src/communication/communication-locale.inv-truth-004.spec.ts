import { BadRequestException } from '@nestjs/common';
import { CommunicationLocaleService } from './communication-locale.service';
import { CRITICAL_RECOVERY_TEMPLATE_KEYS } from './communication-locale.helper';
import { ActivateLanguageDto } from './dto/communication-locale.dto';

/**
 * INV-TRUTH-004 / feature-09 FR-005 (BP-COMMS-LOCALIZATION-AC-001): "every
 * critical and recovery template is present" is decided from a database
 * aggregate over the critical keys, never from a read capped at the number of
 * keys. The findMany double returns exactly `cap` rows that repeat one key, so
 * a prefix computation would report keys missing that the aggregate has.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const KEYS = [...CRITICAL_RECOVERY_TEMPLATE_KEYS];

function build(presentKeys: string[]) {
  const prisma = {
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
    communication_language_activations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'a-1',
        ...data,
      })),
    },
    communication_locale_templates: {
      findMany: jest.fn(async () =>
        KEYS.map(() => ({ template_key: KEYS[0] })),
      ),
      groupBy: jest.fn(async () =>
        presentKeys.map((template_key) => ({ template_key })),
      ),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new CommunicationLocaleService(
    prisma as never,
    audit as never,
  );
  return { prisma, service };
}

const dto = { intent_id: INTENT, language_code: 'ar' } as ActivateLanguageDto;

describe('FR-005 language activation coverage is a database aggregate (INV-TRUTH-004)', () => {
  it('BP-COMMS-LOCALIZATION-AC-001 activates when the aggregate holds every critical key, whatever a capped read would show', async () => {
    const { prisma, service } = build(KEYS);
    const out = await service.activateLanguage(TENANT, USER, dto);
    expect(out).toMatchObject({ language_code: 'ar', replayed: false });
    expect(prisma.communication_locale_templates.groupBy.mock.calls[0]).toEqual(
      [
        {
          by: ['template_key'],
          where: {
            tenant_id: TENANT,
            language_code: 'ar',
            template_key: { in: KEYS },
          },
          orderBy: { template_key: 'asc' },
        },
      ],
    );
  });

  it('BP-COMMS-LOCALIZATION-AC-001 refuses and names exactly the keys the aggregate lacks', async () => {
    const { prisma, service } = build(KEYS.slice(1));
    const refused = service.activateLanguage(TENANT, USER, dto);
    await expect(refused).rejects.toBeInstanceOf(BadRequestException);
    await expect(refused).rejects.toMatchObject({
      response: { missing_template_keys: [KEYS[0]] },
    });
    expect(
      prisma.communication_language_activations.create,
    ).not.toHaveBeenCalled();
  });
});
