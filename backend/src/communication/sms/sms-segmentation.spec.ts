import { CommunicationPreviewCheckService } from '../communication-preview-check.service';
import { CommunicationPreviewCheckController } from '../communication-preview-check.controller';
import { CreatePreviewCheckDto } from '../dto/communication-preview-check.dto';
import { assertOrganizationAccessibleToActor } from '../../common/organization-tenant-guard';
import { measureSmsSegments } from './sms-segmentation.helper';

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-DISCLOSURE-001, AC
 * BP-COMMS-SMS-DISCLOSURE-AC-001): Unicode segmentation and encoding tests.
 * The measurement is exercised directly and through the preview-check service
 * and route, with a mocked Prisma transaction.
 */

jest.mock('../../common/organization-tenant-guard', () => ({
  assertOrganizationAccessibleToActor: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const USER = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

describe('FR-017 BP-COMMS-SMS-DISCLOSURE-AC-001: GSM-7 segmentation', () => {
  it('sends 160 basic-set septets in one segment and 161 in two', () => {
    expect(measureSmsSegments('a'.repeat(160))).toMatchObject({
      encoding: 'GSM-7',
      units: 160,
      segments: 1,
    });
    expect(measureSmsSegments('a'.repeat(161))).toMatchObject({
      encoding: 'GSM-7',
      units: 161,
      segments: 2,
    });
  });

  it('uses 153 septets per concatenated part once a body is multipart', () => {
    expect(measureSmsSegments('a'.repeat(153 * 2 + 1)).segments).toBe(3);
    expect(measureSmsSegments('a'.repeat(153 * 2)).segments).toBe(2);
  });

  it('costs two septets for each extension-table character', () => {
    // 80 euro signs are 160 septets: one segment. 81 are 162: two segments.
    expect(measureSmsSegments('€'.repeat(80))).toMatchObject({
      encoding: 'GSM-7',
      units: 160,
      segments: 1,
    });
    expect(measureSmsSegments('€'.repeat(81))).toMatchObject({
      encoding: 'GSM-7',
      units: 162,
      segments: 2,
    });
  });

  it('keeps accented basic-set letters in GSM-7 and reports their UTF-8 bytes', () => {
    const result = measureSmsSegments('Résumé à 9h');
    expect(result.encoding).toBe('GSM-7');
    expect(result.utf8_bytes).toBe(Buffer.byteLength('Résumé à 9h', 'utf8'));
  });
});

describe('FR-017 BP-COMMS-SMS-DISCLOSURE-AC-001: UCS-2 segmentation', () => {
  it('switches the whole body to UCS-2 when one character is outside GSM', () => {
    expect(measureSmsSegments('Hello 😀')).toMatchObject({
      encoding: 'UCS-2',
      units: 8, // 6 letters and a space, plus a surrogate pair of 2 units
      segments: 1,
    });
    expect(measureSmsSegments('Hi 你好')).toMatchObject({
      encoding: 'UCS-2',
      segments: 1,
    });
  });

  it('sends 70 UTF-16 units in one segment and 71 in two', () => {
    expect(measureSmsSegments('你'.repeat(70))).toMatchObject({
      encoding: 'UCS-2',
      units: 70,
      segments: 1,
    });
    expect(measureSmsSegments('你'.repeat(71)).segments).toBe(2);
  });

  it('counts a surrogate pair as two units so an emoji cannot split across segments', () => {
    // 35 emoji are 70 UTF-16 units: one segment. 36 are 72 units: two segments.
    expect(measureSmsSegments('😀'.repeat(35))).toMatchObject({
      encoding: 'UCS-2',
      units: 70,
      segments: 1,
    });
    expect(measureSmsSegments('😀'.repeat(36))).toMatchObject({
      encoding: 'UCS-2',
      units: 72,
      segments: 2,
    });
  });

  it('uses 67 units per concatenated UCS-2 part', () => {
    expect(measureSmsSegments('你'.repeat(67 * 2 + 1)).segments).toBe(3);
  });

  it('reports zero segments for an empty body', () => {
    expect(measureSmsSegments('')).toEqual({
      encoding: 'GSM-7',
      units: 0,
      segments: 0,
      utf8_bytes: 0,
    });
  });
});

describe('FR-017 BP-COMMS-SMS-DISCLOSURE-AC-001: preview-check route reports segmentation', () => {
  type Row = Record<string, unknown>;

  function buildService() {
    const rows: Row[] = [];
    const prisma = {
      $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
      communication_preview_checks: {
        findFirst: jest.fn(
          async (args: { where: { tenant_id: string; intent_id: string } }) =>
            rows.find(
              (r) =>
                r.tenant_id === args.where.tenant_id &&
                r.intent_id === args.where.intent_id,
            ) ?? null,
        ),
        create: jest.fn(async (args: { data: Row }) => {
          const row = { id: `pc-${rows.length + 1}`, ...args.data };
          rows.push(row);
          return row;
        }),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const service = new CommunicationPreviewCheckService(
      prisma as never,
      audit as never,
    );
    return { service };
  }

  function smsDto(body: string): CreatePreviewCheckDto {
    return {
      intent_id: INTENT,
      organization_id: SCHOOL,
      channel: 'sms',
      body,
    } as CreatePreviewCheckDto;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    (assertOrganizationAccessibleToActor as jest.Mock).mockResolvedValue(
      undefined,
    );
  });

  it('returns encoding, segments and bytes for an SMS through the route', async () => {
    const { service } = buildService();
    const controller = new CommunicationPreviewCheckController(service);
    const result = await controller.recordCheck(
      { user: { sub: USER, tenant_id: TENANT } } as never,
      smsDto('Meeting moved to 9am 😀'),
    );
    expect(result).toMatchObject({
      decision: 'allowed',
      sms_encoding: 'UCS-2',
      sms_segments: 1,
      sms_utf8_bytes: Buffer.byteLength('Meeting moved to 9am 😀', 'utf8'),
    });
  });

  it('returns the same segmentation on replay of the committed intent', async () => {
    const { service } = buildService();
    const body = 'Meeting moved to 9am 😀'.repeat(4);
    const first = await service.recordCheck(TENANT, USER, smsDto(body));
    const replay = await service.recordCheck(TENANT, USER, smsDto(body));
    expect(replay.replayed).toBe(true);
    expect(replay.sms_segments).toBe(first.sms_segments);
    expect(replay.sms_encoding).toBe('UCS-2');
  });

  it('reports null segmentation for an email check', async () => {
    const { service } = buildService();
    const result = await service.recordCheck(TENANT, USER, {
      intent_id: INTENT,
      organization_id: SCHOOL,
      channel: 'email',
      subject: 'Trip reminder',
      body: 'Bring a packed lunch on Friday.',
    } as CreatePreviewCheckDto);
    expect(result).toMatchObject({
      sms_encoding: null,
      sms_segments: null,
      sms_utf8_bytes: null,
    });
  });

  it('still refuses sensitive detail in an SMS whose segmentation is measured', async () => {
    const { service } = buildService();
    const result = await service.recordCheck(
      TENANT,
      USER,
      smsDto('Your child has an absence on 3 May; fees overdue.'),
    );
    expect(result.decision).toBe('refused');
    expect(result.categories).toEqual(expect.arrayContaining(['absence']));
    expect(result.sms_segments).toBe(1);
  });
});
