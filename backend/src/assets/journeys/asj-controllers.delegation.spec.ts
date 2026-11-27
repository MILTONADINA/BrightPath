import { AssetJourneyAcquisitionController } from './asj-acquisition.controller';
import { AssetJourneyCustodyController } from './asj-custody.controller';
import { AssetJourneyDisposalController } from './asj-disposal.controller';
import { AssetJourneyMaintenanceController } from './asj-maintenance.controller';
import { AssetJourneyReportsController } from './asj-reports.controller';

/**
 * Journey routes forward the authenticated actor id plus params to the owning
 * service; each controller gets distinct service stubs per constructor slot so
 * a route wired to the wrong collaborator fails.
 */
const ID = '22222222-2222-2222-2222-222222222222';
const req = { user: { sub: 'actor-9' } } as never;
const dto = { intent_id: 'i' } as never;

function stub(tag: string): Record<string, jest.Mock> {
  return new Proxy({} as Record<string, jest.Mock>, {
    get(target, key: string) {
      target[key] ??= jest.fn().mockResolvedValue({ via: `${tag}.${key}` });
      return target[key];
    },
  });
}

type Case = [string, (c: any) => unknown, string, unknown[]];
const suites: Array<[string, new (...s: any[]) => any, string[], Case[]]> = [
  [
    'acquisition',
    AssetJourneyAcquisitionController,
    ['acq', 'adv', 'cls'],
    [
      [
        'commit',
        (c) => c.commit(ID, dto, req),
        'acq.recordCommitment',
        ['actor-9', ID, dto],
      ],
      [
        'receive',
        (c) => c.receive(dto, req),
        'acq.recordReceipt',
        ['actor-9', dto],
      ],
      [
        'listAdvisories',
        (c) =>
          c.listAdvisories(
            { organizationId: 'o1', limit: 5, cursor: 'c' },
            req,
          ),
        'adv.list',
        ['actor-9', 'o1', 5, 'c'],
      ],
      [
        'activateClass',
        (c) => c.activateClass(dto, req),
        'cls.record',
        ['actor-9', dto],
      ],
    ],
  ],
  [
    'custody',
    AssetJourneyCustodyController,
    ['hand', 'tr'],
    [
      [
        'handover',
        (c) => c.handover(dto, req),
        'hand.createHandover',
        ['actor-9', dto],
      ],
      [
        'acknowledge',
        (c) => c.acknowledge(ID, dto, req),
        'hand.acknowledge',
        ['actor-9', ID, dto],
      ],
      [
        'reserve',
        (c) => c.reserve(ID, dto, req),
        'hand.reserve',
        ['actor-9', ID, dto],
      ],
      [
        'transition',
        (c) => c.transition(ID, dto, req),
        'tr.transition',
        ['actor-9', ID, dto],
      ],
    ],
  ],
  [
    'disposal',
    AssetJourneyDisposalController,
    ['disp', 'corr'],
    [
      ['request', (c) => c.request(dto, req), 'disp.request', ['actor-9', dto]],
      [
        'approve',
        (c) => c.approve(ID, dto, req),
        'disp.approve',
        ['actor-9', ID, dto],
      ],
      [
        'complete',
        (c) => c.complete(ID, dto, req),
        'disp.complete',
        ['actor-9', ID, dto],
      ],
      [
        'reverse',
        (c) => c.reverse(ID, dto, req),
        'corr.reverse',
        ['actor-9', ID, dto],
      ],
      [
        'correct',
        (c) => c.correct(ID, dto, req),
        'corr.correct',
        ['actor-9', ID, dto],
      ],
    ],
  ],
  [
    'maintenance',
    AssetJourneyMaintenanceController,
    ['mnt'],
    [
      [
        'reportFault',
        (c) => c.reportFault(dto, req),
        'mnt.reportFault',
        ['actor-9', dto],
      ],
      [
        'issue',
        (c) => c.issue(dto, req),
        'mnt.issueWorkOrder',
        ['actor-9', dto],
      ],
      [
        'accept',
        (c) => c.accept(ID, dto, req),
        'mnt.accept',
        ['actor-9', ID, dto],
      ],
    ],
  ],
  [
    'reports',
    AssetJourneyReportsController,
    ['rep', 'cus', 'scan'],
    [
      ['register', (c) => c.register({}, req), 'rep.register', ['actor-9', {}]],
      [
        'valuation',
        (c) => c.valuation({}, req),
        'rep.valuation',
        ['actor-9', {}],
      ],
      [
        'maintenance',
        (c) => c.maintenance({}, req),
        'rep.maintenance',
        ['actor-9', {}],
      ],
      ['missing', (c) => c.missing({}, req), 'rep.missing', ['actor-9', {}]],
      ['custody', (c) => c.custody({}, req), 'cus.custody', ['actor-9', {}]],
      ['scan', (c) => c.scan(dto, req), 'scan.ingest', ['actor-9', dto]],
    ],
  ],
];

describe.each(suites)(
  'asset journey %s controller',
  (_n, Ctrl, tags, cases) => {
    it.each(cases)(
      '%s routes to the owning service',
      async (_m, call, target, args) => {
        const stubs = tags.map(stub);
        const ctrl = new Ctrl(...stubs);
        await expect(call(ctrl)).resolves.toEqual({ via: target });
        const [tag, method] = target.split('.');
        expect(stubs[tags.indexOf(tag)][method]).toHaveBeenCalledWith(...args);
      },
    );
  },
);

describe('asset journey stock report', () => {
  it('is refused for every caller (no stock report grant source)', () => {
    const ctrl = new AssetJourneyReportsController(
      stub('a') as never,
      stub('b') as never,
      stub('c') as never,
    );
    expect(() => ctrl.stock({} as never)).toThrow();
  });
});
