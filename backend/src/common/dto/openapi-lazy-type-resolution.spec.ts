import 'reflect-metadata';
import * as lmsMaterials from '../../lms/dto/lms-materials-detailed.dto';
import * as courseMaterials from '../../academic/dto/course-materials-by-courses.dto';
import * as financialLedger from '../../financial/financial-ledger-response.dto';
import * as transportError from '../../transport/dto/transport-error-response.dto';
import * as contactPaused from '../../contact/contact-paused-error.dto';
import * as planDetailed from '../../finance/dto/payment-plan-detailed-response.dto';
import * as planSummary from '../../finance/dto/payment-plan-summary-response.dto';
import * as creditNote from '../../finance/dto/credit-note-redemption.dto';
import * as platformRevenue from '../../platform/dto/platform-revenue-response.dto';
import * as reportDataset from '../../analytics/dto/report-dataset-response.dto';
import * as replaceTimetable from '../../timetable/dto/replace-timetable-entries.dto';

const MODULES: Record<string, Record<string, unknown>> = {
  lmsMaterials,
  courseMaterials,
  financialLedger,
  transportError,
  contactPaused,
  planDetailed,
  planSummary,
  creditNote,
  platformRevenue,
  reportDataset,
  replaceTimetable,
};

const isClass = (v: unknown): v is new () => object =>
  typeof v === 'function' &&
  /^class\s/.test(Function.prototype.toString.call(v));

/**
 * A lazy `type: () => X` in @ApiProperty is only evaluated when the OpenAPI
 * document is built. A thunk that resolves to undefined (circular import,
 * renamed class) silently degrades the published contract to `object`, which
 * then flows into the generated TypeScript and Dart clients.
 */
describe('OpenAPI lazy type thunks resolve to real DTO classes', () => {
  const lazy: Array<[string, string, unknown]> = [];
  for (const [mod, exports] of Object.entries(MODULES)) {
    for (const [name, cls] of Object.entries(exports)) {
      if (!isClass(cls)) continue;
      const props: string[] =
        Reflect.getMetadata('swagger/apiModelPropertiesArray', cls.prototype) ??
        [];
      for (const raw of props) {
        const prop = raw.replace(/^:/, '');
        const meta = Reflect.getMetadata(
          'swagger/apiModelProperties',
          cls.prototype,
          prop,
        );
        const type = meta?.type;
        // Arrow functions have no prototype; constructors (String, a DTO class) do.
        if (typeof type === 'function' && type.prototype === undefined) {
          lazy.push([`${mod}.${name}.${prop}`, prop, type]);
        }
      }
    }
  }

  it('finds lazy thunks in the audited DTO modules', () => {
    expect(lazy.length).toBeGreaterThanOrEqual(10);
  });

  it.each(lazy)('%s', (_label, _prop, thunk) => {
    const resolved = (thunk as () => unknown)();
    const target = Array.isArray(resolved) ? resolved[0] : resolved;
    expect(isClass(target)).toBe(true);
  });
});
