// Feature 64 FR-014 / FR-015 proofs through the real controllers and HTTP helpers
// (service ports are boundary fakes; the Response is a fake that records headers/status).
import 'reflect-metadata';
import { DECORATORS } from '@nestjs/swagger';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LmsAssignmentJourneyController } from '../lms-assignment-journey.controller';
import { LmsAssignmentJourneyLearnerController } from './lms-assignment-journey-learner.controller';
import { LmsAssignmentJourneyResultsController } from './lms-assignment-journey-results.controller';
import { LmsAssignmentJourneyLatenessController } from './lms-assignment-journey-lateness.controller';
import { noStore, replayAware } from './lms-assignment-journey-http.helper';
import {
  LmsAssignmentJourneyLatenessReviewDto,
  LmsAssignmentJourneyPublishDto,
  LmsAssignmentJourneyRecordResultDto,
  LmsAssignmentJourneyRetryDeliveryDto,
} from '../dto/lms-assignment-journey.dto';

const ID = '11111111-1111-4111-8111-111111111111';
const fakeRes = () => {
  const headers: Record<string, string> = {};
  const res = {
    headers,
    statusCode: undefined as number | undefined,
    setHeader: jest.fn((k: string, v: string) => {
      headers[k] = v;
    }),
    status: jest.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
  };
  return res;
};
const req = {
  headers: { 'idempotency-key': 'k-12345678' },
  user: { sub: ID, tenant_id: ID },
} as never;
const ok = jest.fn().mockResolvedValue({ replayed: false, body: { ok: true } });
const replay = jest
  .fn()
  .mockResolvedValue({ replayed: true, body: { ok: true } });
const plain = jest.fn().mockResolvedValue({ items: [] });

describe('feature 64 FR-015 no-store behaviour (real helpers and handlers)', () => {
  it('BP-BLUEPRINT-0653-001 FR-015: noStore sets Cache-Control no-store and replayAware answers 201 for a new effect and 200 for a replay', () => {
    const res = fakeRes();
    noStore(res as never);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    const fresh = fakeRes();
    expect(replayAware(fresh as never, { replayed: false, body: 'b' })).toBe(
      'b',
    );
    expect(fresh.statusCode).toBe(201);
    expect(fresh.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    const again = fakeRes();
    replayAware(again as never, { replayed: true, body: 'b' });
    expect(again.statusCode).toBe(200);
    expect(again.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });

  it('BP-BLUEPRINT-0654-001 FR-015: staff, learner, results and lateness handlers emit no-store and 201/200 on the real controllers', async () => {
    const pub = { publish: ok, listDeliveries: plain };
    const late = { review: replay };
    const retry = { retry: plain };
    const staff = new LmsAssignmentJourneyController(
      pub as never,
      late as never,
      retry as never,
    );
    const learner = new LmsAssignmentJourneyLearnerController(
      { publishedVersion: plain, listMine: plain } as never,
      { learnerResults: plain, markRead: plain } as never,
    );
    const results = new LmsAssignmentJourneyResultsController(
      { record: ok, history: plain } as never,
      { list: plain } as never,
    );
    const facts = new LmsAssignmentJourneyLatenessController({
      list: plain,
    } as never);
    const q = {} as never;
    const dto = {} as never;
    const calls: Array<[string, (r: never) => unknown, number | undefined]> = [
      ['publish', (r) => staff.publish(ID, dto, req, r), 201],
      ['deliveries', (r) => staff.deliveries(ID, ID, q, req, r), undefined],
      [
        'retryDelivery',
        (r) => staff.retryDelivery(ID, ID, ID, dto, req, r),
        undefined,
      ],
      ['reviewLateness', (r) => staff.reviewLateness(ID, dto, req, r), 200],
      [
        'publishedVersion',
        (r) => learner.publishedVersion(ID, req, r),
        undefined,
      ],
      ['myAttempts', (r) => learner.myAttempts(ID, q, req, r), undefined],
      ['myResults', (r) => learner.myResults(ID, req, r), undefined],
      ['attempts', (r) => results.attempts(ID, q, req, r), undefined],
      ['record', (r) => results.record(ID, dto, req, r), 201],
      ['history', (r) => results.history(ID, q, req, r), undefined],
      ['facts.list', (r) => facts.list(ID, q, req, r), undefined],
    ];
    expect(Array.from(calls).length).toBeGreaterThan(0);
    for (const [name, call, status] of calls) {
      const res = fakeRes();
      await call(res as never);
      expect([name, res.headers['Cache-Control']]).toEqual([name, 'no-store']);
      expect([name, res.statusCode]).toEqual([name, status]);
    }
  });
});

describe('feature 64 FR-014 OpenAPI and DTO metadata', () => {
  const controllers: Array<[string, { prototype: object }]> = [
    ['staff', LmsAssignmentJourneyController],
    ['learner', LmsAssignmentJourneyLearnerController],
    ['results', LmsAssignmentJourneyResultsController],
    ['lateness', LmsAssignmentJourneyLatenessController],
  ];

  it('BP-BLUEPRINT-0653-001 FR-014: every journey route handler carries a non-empty ApiOperation summary', () => {
    let count = 0;
    for (const [label, ctrl] of controllers) {
      const proto = ctrl.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler = proto[name];
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const op = Reflect.getMetadata(DECORATORS.API_OPERATION, handler) as
          { summary?: string } | undefined;
        expect([
          label,
          name,
          typeof op?.summary === 'string' && op.summary.length > 0,
        ]).toEqual([label, name, true]);
        count += 1;
      }
    }
    expect(count).toBe(12);
  });

  it('BP-BLUEPRINT-0656-001 FR-014: every property of each journey body DTO carries swagger metadata and the DTOs validate', async () => {
    const dtos = [
      LmsAssignmentJourneyPublishDto,
      LmsAssignmentJourneyRetryDeliveryDto,
      LmsAssignmentJourneyRecordResultDto,
      LmsAssignmentJourneyLatenessReviewDto,
    ];
    for (const dto of dtos) {
      const props =
        (Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES_ARRAY,
          dto.prototype,
        ) as string[]) ?? [];
      expect([dto.name, props.length > 0]).toEqual([dto.name, true]);
      for (const p of props) {
        const meta = Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          dto.prototype,
          p.replace(/^:/, ''),
        );
        expect([dto.name, p, meta !== undefined]).toEqual([dto.name, p, true]);
      }
      expect(
        (await validate(plainToInstance(dto, { intent_id: 'nope' }))).length,
      ).toBeGreaterThan(0);
    }
  });

  it('BP-BLUEPRINT-0653-001 FR-014: extension idempotency is out of scope for feature 64 (owned by feature 65 POST /lms/assignments/:id/extensions); no journey route mutates extensions', () => {
    const names = controllers.flatMap(([, c]) =>
      Object.getOwnPropertyNames(c.prototype),
    );
    expect(names.filter((n) => /extend|extension/i.test(n))).toEqual([]);
  });
});
