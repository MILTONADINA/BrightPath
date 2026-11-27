import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { defaultMetadataStorage } from 'class-transformer/cjs/storage';
import * as cohort from './finance-statement-cohort.dto';
import * as writeoff from './finance-writeoff.dto';

type Ctor = new () => object;

function classesOf(mod: Record<string, unknown>): Ctor[] {
  return Object.entries(mod)
    .filter(
      (entry): entry is [string, Ctor] =>
        typeof entry[1] === 'function' && /^[A-Z]/.test(entry[0]),
    )
    .map((entry) => entry[1]);
}

function invokeThunks(cls: Ctor) {
  const props = (
    (Reflect.getMetadata('swagger/apiModelPropertiesArray', cls.prototype) ??
      []) as string[]
  ).map((p) => p.replace(/^:/, ''));
  for (const prop of props) {
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      cls.prototype,
      prop,
    ) as { type?: unknown };
    if (
      typeof meta?.type === 'function' &&
      !Function.prototype.toString.call(meta.type).startsWith('class')
    ) {
      (meta.type as () => unknown)();
    }
    const typed = defaultMetadataStorage.findTypeMetadata(cls, prop);
    if (typed) typed.typeFunction({ object: {}, property: prop });
  }
  plainToInstance(cls, { limit: '25', kind: 'invoices' });
}

describe('finance statement and write-off DTO thunks', () => {
  it('resolves swagger and class-transformer type functions', () => {
    for (const cls of [...classesOf(cohort), ...classesOf(writeoff)])
      invokeThunks(cls);
    const page = plainToInstance(cohort.RecordBoundaryStatementPageQueryDto, {
      kind: 'payments',
      limit: '10',
    });
    expect(page.limit).toBe(10);
    const list = plainToInstance(writeoff.RecordBoundaryWriteoffListQueryDto, {
      invoice_id: 'inv-1',
      limit: '5',
    });
    expect(list.limit).toBe(5);
  });
});
