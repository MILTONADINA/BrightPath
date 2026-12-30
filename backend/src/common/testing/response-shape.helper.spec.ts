import {
  ApiOkResponse,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { selectHonouringPrisma } from './prisma-select.spec-helper';
import {
  publishedResponseType,
  responseShapeMismatches,
  routeResponseMismatches,
} from './response-shape.spec-helper';

class Child {
  @ApiProperty({ type: 'integer' }) n!: number;
}

class Shape {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) at!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  day!: string | null;
  @ApiProperty({ type: String, enum: ['A', 'B'] }) state!: string;
  @ApiPropertyOptional({ type: Boolean }) flag?: boolean;
  @ApiProperty({ type: [Child] }) children!: Child[];
  @ApiProperty({ type: Child }) child!: Child;
  @ApiProperty({ type: 'object', additionalProperties: true })
  body!: Record<string, unknown>;
}

class Routes {
  @ApiOkResponse({ type: Shape }) typed() {}
  @ApiOkResponse({ description: 'description only' }) untyped() {}
}

const valid = () => ({
  id: '11111111-1111-4111-8111-111111111111',
  at: new Date('2026-06-15T10:00:00Z'),
  day: '2026-06-15',
  state: 'A',
  children: [{ n: 1 }],
  child: { n: 2 },
  body: { any: 'thing' },
});

describe('INV-CONTRACT-023 response-shape spec helper', () => {
  it('accepts the exact wire shape (a Date serialises to the declared date-time string)', () => {
    expect(responseShapeMismatches(Shape, valid())).toEqual([]);
    expect(
      responseShapeMismatches(Shape, { ...valid(), day: null, flag: true }),
    ).toEqual([]);
    expect(routeResponseMismatches(Routes, 'typed', valid())).toEqual([]);
  });

  it('reports a missing required property and an undeclared one', () => {
    const missing: Record<string, unknown> = valid();
    delete missing.state;
    expect(responseShapeMismatches(Shape, missing)).toEqual([
      '$.state: required but missing',
    ]);
    expect(responseShapeMismatches(Shape, { ...valid(), extra: 1 })).toEqual([
      '$.extra: not declared by Shape',
    ]);
  });

  it('reports null where the DTO is not nullable, a wrong scalar, format or enum', () => {
    expect(
      responseShapeMismatches(Shape, {
        ...valid(),
        id: null,
        at: 'yesterday',
        day: '15/06/2026',
        state: 'C',
        flag: 'yes',
      }),
    ).toEqual([
      '$.id: null but not nullable',
      '$.at: expected an ISO date-time',
      '$.day: expected a YYYY-MM-DD date',
      '$.state: "C" is not in the declared enum',
      '$.flag: expected boolean, received string',
    ]);
  });

  it('recurses into nested DTOs and array items, and checks integers and objects', () => {
    expect(
      responseShapeMismatches(Shape, {
        ...valid(),
        children: [{ n: 1.5 }, { n: 1, extra: true }],
        child: 'not-an-object',
        body: [],
      }),
    ).toEqual([
      '$.children[0].n: expected an integer',
      '$.children[1].extra: not declared by Child',
      '$.child: expected an object (Child)',
      '$.body: expected an object',
    ]);
    expect(
      responseShapeMismatches(Shape, { ...valid(), children: { n: 1 } }),
    ).toEqual(['$.children: expected an array']);
  });

  it('refuses a route that publishes a description-only 2xx response', () => {
    expect(publishedResponseType(Routes, 'typed')).toBe(Shape);
    expect(() => publishedResponseType(Routes, 'untyped')).toThrow(
      'Routes.untyped publishes 0 typed 2xx responses',
    );
  });
});

describe('selectHonouringPrisma', () => {
  const rows = [{ id: 'r1', a: 1, b: 2, nested: { x: 1, y: 2 } }];
  const delegate = {
    findFirst: async (_args?: object) => ({ ...rows[0] }),
    findMany: async (_args?: object) => rows.map((r) => ({ ...r })),
    count: async (_args?: object) => rows.length,
  };
  const client = {
    things: delegate,
    $transaction: async (cb: (tx: object) => unknown) =>
      cb({ things: delegate }),
  };
  const prisma = selectHonouringPrisma(client);

  it('projects reads onto `select`, including nested selects, and leaves unselected calls whole', async () => {
    expect(
      await prisma.things.findFirst({
        select: { id: true, b: false, nested: { select: { y: true } } },
      }),
    ).toEqual({ id: 'r1', nested: { y: 2 } });
    expect(await prisma.things.findMany({ select: { a: true } })).toEqual([
      { a: 1 },
    ]);
    expect(await prisma.things.findFirst()).toEqual(rows[0]);
    expect(await prisma.things.count()).toBe(1);
  });

  it('projects inside a transaction client too', async () => {
    const inside = await prisma.$transaction((tx) =>
      (tx as typeof client).things.findFirst({ select: { b: true } }),
    );
    expect(inside).toEqual({ b: 2 });
  });
});
