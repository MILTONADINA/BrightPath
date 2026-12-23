import { ContextIdFactory, Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import {
  APPROVER_FAMILIES,
  approverOperation,
} from '../approver-grants/approver-families';
import {
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AlumniOutcomesModule } from './alumni-outcomes.module';
import { AlumniWirePrerequisitesController } from './alumni-wire-prerequisites.controller';
import {
  NAMED_EVIDENCE_APPROVER,
  type EvidenceApproverFamily,
  type NamedEvidenceApprover,
} from './governed-evidence/evidence-contract';

// The "no listed nomination family" cases hold the closed list without the four
// names approver-grants round 4 adds, before and after it joins.
jest.mock('../approver-grants/approver-families', () => {
  const actual = jest.requireActual<
    typeof import('../approver-grants/approver-families')
  >('../approver-grants/approver-families');
  const pending = [
    'METRIC_VALUES',
    'GEOGRAPHY',
    'JOURNEY',
    'WIRE_PREREQUISITE',
  ];
  return {
    ...actual,
    APPROVER_FAMILIES: actual.APPROVER_FAMILIES.filter(
      (family: string) => !pending.includes(family),
    ),
  };
});

/** Only what other modules own is mocked; a missing alumni provider still fails. */
const outsideThisModule = (token: unknown) =>
  /Alumni|ALUMNI|Evidence|EVIDENCE/.test(
    typeof token === 'function' ? token.name : String(token),
  )
    ? undefined
    : {};

async function compiled(w = world()) {
  return Test.createTestingModule({ imports: [AlumniOutcomesModule] })
    .useMocker(outsideThisModule)
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .compile();
}

describe('AlumniOutcomesModule wiring (feature 49 FR-018)', () => {
  it('AC2 compiles with its real providers and resolves the wire prerequisite controller', async () => {
    const module = await compiled();
    const context = ContextIdFactory.create();
    module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
    await expect(
      module.resolve(AlumniWirePrerequisitesController, context, {
        strict: false,
      }),
    ).resolves.toBeInstanceOf(AlumniWirePrerequisitesController);
    await module.close();
  });

  it.each<EvidenceApproverFamily>([
    'METRIC_VALUES',
    'GEOGRAPHY',
    'JOURNEY',
    'WIRE_PREREQUISITE',
  ])(
    'AC3 %s has no listed nomination family, so the port stays unbound and refuses',
    async (family) => {
      const w = world();
      // Named for every family the school can name today.
      for (const listed of APPROVER_FAMILIES)
        w.nominated({ operations: [approverOperation(listed)] });
      const module = await compiled(w);
      // Request scoped since the port is bound to the grant adapter.
      const context = ContextIdFactory.create();
      module.registerRequestByContextId(
        { user: { tenant_id: TENANT } },
        context,
      );
      const port = await module.resolve<NamedEvidenceApprover>(
        NAMED_EVIDENCE_APPROVER,
        context,
        { strict: false },
      );
      await expect(port.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        false,
      );
      await module.close();
    },
  );

  it.each(['draft', 'publish', 'list'])(
    'AC2 the wire prerequisite route %s is refused in a release runtime',
    (method) => {
      const before = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const handler = Object.getOwnPropertyDescriptor(
          AlumniWirePrerequisitesController.prototype,
          method,
        )?.value as () => void;
        expect(handler).toEqual(expect.any(Function));
        const context = new ExecutionContextHost(
          [],
          AlumniWirePrerequisitesController,
          handler,
        );
        expect(() =>
          new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
        ).toThrow();
      } finally {
        process.env.NODE_ENV = before;
      }
    },
  );
});
