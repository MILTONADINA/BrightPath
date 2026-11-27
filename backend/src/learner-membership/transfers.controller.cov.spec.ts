import { TransfersController } from './transfers.controller';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const ACTOR = '00000000-0000-4000-8000-0000000000a2';
const ID = '00000000-0000-4000-8000-0000000000a3';
const req: any = { user: { tenant_id: TENANT, sub: ACTOR } };

describe('TransfersController delegation', () => {
  const sagas = {
    open: jest.fn(),
    decide: jest.fn(),
    handover: jest.fn(),
    compensate: jest.fn(),
    list: jest.fn(),
    get: jest.fn(),
  };
  const transferIn = { admit: jest.fn() };
  const handovers = { issue: jest.fn() };
  const c = new TransfersController(
    sagas as any,
    transferIn as any,
    handovers as any,
  );
  const dto: any = { marker: 1 };

  beforeEach(() => {
    jest.clearAllMocks();
    for (const m of [
      ...Object.values(sagas),
      transferIn.admit,
      handovers.issue,
    ])
      m.mockReturnValue({ ok: true });
  });

  it.each([
    ['open', () => c.open(dto, req), sagas.open, [TENANT, ACTOR, dto]],
    [
      'sourceDecision',
      () => c.sourceDecision(ID, dto, req),
      sagas.decide,
      [TENANT, ACTOR, ID, 'source_decision', dto],
    ],
    [
      'destinationDecision',
      () => c.destinationDecision(ID, dto, req),
      sagas.decide,
      [TENANT, ACTOR, ID, 'destination_decision', dto],
    ],
    [
      'handover',
      () => c.handover(ID, dto, req),
      sagas.handover,
      [TENANT, ACTOR, ID, dto],
    ],
    [
      'admit',
      () => c.admit(ID, dto, req),
      transferIn.admit,
      [TENANT, ACTOR, ID, dto],
    ],
    [
      'export',
      () => c.export(ID, dto, req),
      handovers.issue,
      [TENANT, ACTOR, ID, dto],
    ],
    [
      'compensate',
      () => c.compensate(ID, dto, req),
      sagas.compensate,
      [TENANT, ACTOR, ID, dto],
    ],
    ['list', () => c.list(dto, req), sagas.list, [TENANT, ACTOR, dto]],
    ['get', () => c.get(ID, req), sagas.get, [TENANT, ACTOR, ID]],
  ])('%s passes session tenant and actor only', (_n, run, dep, args) => {
    expect(run()).toEqual({ ok: true });
    expect(dep).toHaveBeenCalledWith(...(args as unknown[]));
  });

  it('refuses a request lacking a tenant or actor before delegating', () => {
    expect(() => c.get(ID, { user: { sub: ACTOR } } as any)).toThrow();
    expect(() => c.get(ID, { user: { tenant_id: TENANT } } as any)).toThrow();
    expect(sagas.get).not.toHaveBeenCalled();
  });
});
