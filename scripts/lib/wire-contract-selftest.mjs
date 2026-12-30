/**
 * INV-VERIFY-001 / INV-VERIFY-078 (gate [93]): the in-gate mutation proof of
 * scripts/check-wire-contract-roundtrip.mjs (`--selftest`).
 *
 * Every case writes a fixture backend (schema.prisma, controller -> service ->
 * Prisma delegate, response DTO) and an openapi.json into its own temp
 * directory, regenerates the inventory with the REAL builder
 * (scripts/lib/wire-contract-inventory.mjs) and classifies it with the REAL
 * `evaluate` the checker certifies with. The committed inventory and baseline
 * are those of the clean fixture unless a case re-seals them, so a hostile
 * change surfaces exactly as it would against the reviewed repo state.
 *
 * The checker owns inventory coverage: whether each Decimal / @db.Date field
 * still reaches the published contract (openapi.json, from which the TS and
 * Dart clients are generated) and whether the committed inventory and baseline
 * still describe it. The observed wire type / format / nullability of a mapped
 * property is the repo-contract jest's half of gate [93]; a case here never
 * claims a detection the checker does not own.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildInventory } from './wire-contract-inventory.mjs';

const scalar = (name, type, isRequired = true) => ({
  name,
  kind: 'scalar',
  type,
  isRequired,
  isList: false,
});

/** The clean fixture: invoices.amount (Decimal) and invoices.due_on (@db.Date) both reach the API. */
function cleanSpec() {
  return {
    models: [
      {
        name: 'invoices',
        dbName: null,
        fields: [scalar('id', 'String'), scalar('amount', 'Decimal'), scalar('due_on', 'DateTime')],
      },
      {
        name: 'ledger_rows',
        dbName: null,
        fields: [scalar('id', 'String'), scalar('posted_on', 'DateTime', false)],
      },
    ],
    schema: {
      invoices: [
        'id String @id @db.Uuid',
        'amount Decimal @db.Decimal(14, 2)',
        'due_on DateTime @db.Date',
      ],
      ledger_rows: ['id String @id @db.Uuid', 'posted_on DateTime? @db.Date'],
    },
    dtoProps: {
      amount: { type: 'string', pattern: '^-?\\d+(\\.\\d+)?$' },
      due_on: { type: 'string', format: 'date' },
      id: { type: 'string' },
    },
    serviceCall: 'return this.prisma.invoices.findMany({ where: { tenant_id: t } });',
    ledgerCall: 'return this.prisma.ledger_rows.findMany({ where: { tenant_id: t } });',
  };
}

function writeFixture(root, spec) {
  const put = (rel, text) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  };
  put(
    'backend/src/invoices/invoices.service.ts',
    [
      'export class InvoicesService {',
      '  constructor(private readonly prisma: PrismaService) {}',
      `  list(t: string) { ${spec.serviceCall} }`,
      '}',
      '',
    ].join('\n')
  );
  put(
    'backend/src/ledger/ledger.service.ts',
    [
      'export class LedgerService {',
      '  constructor(private readonly prisma: PrismaService) {}',
      `  rows(t: string) { ${spec.ledgerCall} }`,
      '}',
      '',
    ].join('\n')
  );
  put(
    'backend/src/invoices/invoices.controller.ts',
    [
      'export class InvoicesController {',
      '  constructor(private readonly invoices: InvoicesService) {}',
      spec.projectedPage
        ? '  @ProjectedResponse(InvoicePageDto)'
        : '  @ApiOkResponse({ type: [InvoiceDto] })',
      '  list(t: string) { return this.invoices.list(t); }',
      '}',
      '',
    ].join('\n')
  );
  put(
    'backend/src/invoices/invoice.dto.ts',
    'export class InvoiceDto {}\nexport class InvoicePageDto {\n' +
      (spec.exampleOnly || spec.noProjectionMetadata
        ? ''
        : '  @ApiProperty({ type: [InvoiceDto] }) items: InvoiceDto[];\n') +
      '  @ApiProperty({ type: InvoicePageDto }) next: InvoicePageDto;\n}\n'
  );
  const schemaText = Object.entries(spec.schema)
    .map(([model, lines]) => `model ${model} {\n${lines.map((l) => `  ${l}`).join('\n')}\n}\n`)
    .join('\n');
  const openapi = {
    components: {
      schemas: {
        InvoiceDto: { type: 'object', properties: spec.dtoProps },
        InvoicePageDto: {
          type: 'object',
          properties: {
            ...(spec.exampleOnly
              ? {}
              : { items: { type: 'array', items: { $ref: '#/components/schemas/InvoiceDto' } } }),
            next: { $ref: '#/components/schemas/InvoicePageDto' },
          },
          example: { $ref: '#/components/schemas/InvoiceDto' },
        },
      },
    },
  };
  return { repoRoot: root, dmmfModels: spec.models, schemaText, openapi };
}

function inventoryOf(spec) {
  const root = mkdtempSync(join(tmpdir(), 'wire-contract-selftest-'));
  try {
    return buildInventory(writeFixture(root, spec));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const sealedBaseline = (inv) => ({
  inventoryFloor: inv.totals.fields,
  mappedFloor: inv.totals.mappedFields,
  unmapped: inv.unmapped.map((e) => `${e.model}.${e.field}`).sort(),
  knownMismatches: [],
});

const mutate = (fn) => {
  const s = cleanSpec();
  fn(s);
  return s;
};
const invoices = (s) => s.models.find((m) => m.name === 'invoices');

/**
 * Cases: `reject` must produce at least one failure (a matching one when
 * `needle` is set) or a thrown inventory error; `accept` must produce none.
 * `reseal` regenerates the committed inventory and baseline from the case
 * itself (a reviewed, sealed change); otherwise they stay the clean fixture's.
 */
export const CASES = [
  {
    name: 'a projected page reaches the nested wire DTO, including a recursive schema',
    expect: 'accept',
    reseal: true,
    spec: mutate((s) => {
      s.projectedPage = true;
    }),
  },
  {
    name: 'a projected nested field removed from OpenAPI is still unmapped debt',
    expect: 'reject',
    needle: 'new unmapped field not in baseline: invoices.amount',
    spec: mutate((s) => {
      s.projectedPage = true;
      delete s.dtoProps.amount;
    }),
  },
  {
    name: 'an example reference is not a projected response member',
    expect: 'reject',
    needle: 'new unmapped field not in baseline: invoices.amount',
    spec: mutate((s) => {
      s.projectedPage = true;
      s.exampleOnly = true;
    }),
  },
  {
    name: 'a published child without runtime projection metadata stays unmapped',
    expect: 'reject',
    needle: 'new unmapped field not in baseline: invoices.amount',
    spec: mutate((s) => {
      s.projectedPage = true;
      s.noProjectionMetadata = true;
    }),
  },
  {
    name: 'clean fixture: every Decimal/@db.Date field reaches the contract',
    expect: 'accept',
    spec: cleanSpec(),
  },
  {
    name: 'adding a non-Decimal/Date DTO property changes nothing',
    expect: 'accept',
    spec: mutate((s) => {
      s.dtoProps.memo = { type: 'string' };
    }),
  },
  {
    name: 'a reviewed, re-sealed new Decimal field that reaches the contract',
    expect: 'accept',
    reseal: true,
    spec: mutate((s) => {
      invoices(s).fields.push(scalar('tax', 'Decimal'));
      s.schema.invoices.push('tax Decimal @db.Decimal(14, 2)');
      s.dtoProps.tax = { type: 'string' };
    }),
  },
  {
    name: 'a field that never reaches the published contract (dropped from openapi -> TS/Dart clients)',
    expect: 'reject',
    needle: 'new unmapped field not in baseline: invoices.amount',
    spec: mutate((s) => {
      delete s.dtoProps.amount;
    }),
  },
  {
    name: 'a renamed wire property (amount -> total_amount) no longer round-trips',
    expect: 'reject',
    needle: 'new unmapped field not in baseline: invoices.amount',
    spec: mutate((s) => {
      s.dtoProps.total_amount = s.dtoProps.amount;
      delete s.dtoProps.amount;
    }),
  },
  {
    name: 'the service stops reading the model (the mapping is evidence, not a name match)',
    expect: 'reject',
    needle: 'new unmapped field not in baseline: invoices.due_on',
    spec: mutate((s) => {
      s.serviceCall = 'return [];';
    }),
  },
  {
    name: 'a Decimal retyped to Float (serialises as a JSON number) leaves the inventory',
    expect: 'reject',
    needle: 'inventory floor',
    spec: mutate((s) => {
      invoices(s).fields.find((f) => f.name === 'amount').type = 'Float';
      s.schema.invoices[1] = 'amount Float';
    }),
  },
  {
    name: 'a @db.Date demoted to a timestamp (serialises as an instant) leaves the inventory',
    expect: 'reject',
    needle: 'is stale',
    spec: mutate((s) => {
      s.schema.invoices[2] = 'due_on DateTime @db.Timestamptz(6)';
    }),
  },
  {
    name: 'a @db.Date line DMMF does not resolve fails the cross-check',
    expect: 'reject',
    needle: '@db.Date cross-check',
    spec: mutate((s) => {
      s.schema.invoices.push('orphan DateTime @db.Date');
    }),
  },
  {
    name: 'a dropped Decimal field below the reviewed floor',
    expect: 'reject',
    needle: 'inventory floor',
    spec: mutate((s) => {
      invoices(s).fields = invoices(s).fields.filter((f) => f.name !== 'amount');
      s.schema.invoices.splice(1, 1);
    }),
  },
  {
    name: 'an empty walk is a FAIL even when re-sealed',
    expect: 'reject',
    needle: 'empty walk',
    reseal: true,
    spec: mutate((s) => {
      s.models = [];
      s.schema = {};
    }),
  },
  {
    name: 'a stale committed inventory (renamed projection) is refused',
    expect: 'reject',
    needle: 'is stale',
    committed: (inv) => ({
      ...inv,
      mapped: inv.mapped.map((m) => ({ ...m, property: 'renamed' })),
    }),
    spec: cleanSpec(),
  },
  {
    name: 'a baseline that still lists a now-mapped field must be tightened',
    expect: 'reject',
    needle: 'mapped or gone',
    baseline: (b) => ({ ...b, unmapped: [...b.unmapped, 'invoices.amount'].sort() }),
    spec: cleanSpec(),
  },
  {
    name: 'a hand-lowered floor is refused',
    expect: 'reject',
    needle: 'may only rise',
    baseline: (b) => ({ ...b, mappedFloor: b.mappedFloor - 1 }),
    spec: cleanSpec(),
  },
];

/** Run every case through `evaluate`; returns a process exit code. */
export function runSelftest(evaluate) {
  const clean = inventoryOf(cleanSpec());
  const cleanBaseline = sealedBaseline(clean);
  if (clean.totals.fields < 3 || clean.totals.mappedFields < 2 || clean.unmapped.length < 1
    || clean.mapped.find((m) => m.model === 'invoices' && m.field === 'amount')?.decimalScale !== 2) {
    console.error(
      `FAIL selftest: clean fixture does not exercise mapped and unmapped fields: ${JSON.stringify(clean.totals)}`
    );
    return 1;
  }
  let wrong = 0;
  for (const c of CASES) {
    let failures;
    try {
      const fresh = inventoryOf(c.spec);
      const baseline0 = c.reseal ? sealedBaseline(fresh) : cleanBaseline;
      const committed0 = structuredClone(c.reseal ? fresh : clean);
      failures = evaluate({
        fresh,
        committed: c.committed ? c.committed(committed0) : committed0,
        baseline: c.baseline ? c.baseline(structuredClone(baseline0)) : baseline0,
      });
    } catch (error) {
      failures = [`inventory error: ${error instanceof Error ? error.message : String(error)}`];
    }
    const rejected = failures.length > 0;
    const ok =
      c.expect === 'accept'
        ? !rejected
        : rejected && (!c.needle || failures.some((f) => f.includes(c.needle)));
    if (!ok) {
      wrong += 1;
      console.error(
        `FAIL selftest: ${c.name} — expected ${c.expect}${c.needle ? ` ("${c.needle}")` : ''}, got ${JSON.stringify(failures)}`
      );
    }
  }
  if (wrong > 0) {
    console.error(`FAIL: wire-contract selftest — ${wrong}/${CASES.length} cases misclassified`);
    return 1;
  }
  const rejects = CASES.filter((c) => c.expect === 'reject').length;
  console.log(
    `PASS: wire-contract selftest — ${CASES.length}/${CASES.length} cases (${rejects} reject, ${CASES.length - rejects} accept)`
  );
  return 0;
}
