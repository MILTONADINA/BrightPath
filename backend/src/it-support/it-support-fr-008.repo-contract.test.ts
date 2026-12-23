/**
 * Feature 20 FR-008 (features/feature-20-ict-support.md): each owned row carries
 * exactly one applicability entry per global criterion, a PENDING entry blocks
 * activation, and the ICT ticket vocabulary defined in the backend reaches
 * OpenAPI and the generated Dart and TypeScript projections unchanged.
 *
 * The register, OpenAPI file and projections are governed files outside or
 * beside backend/src, so this runs on the host (INV-VERIFY-097). The PENDING
 * cells themselves wait for their owner review and are not decided here.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1 } from '../common/capabilities/ict-support.capabilities';
import {
  GLOBAL_AC_CELLS,
  evaluateActivationApplicability,
} from '../common/graph-institution-model-policy-helper';
import {
  ICT_TICKET_CATEGORIES,
  ICT_TICKET_PRIORITIES,
  ICT_TICKET_STATUSES,
} from './dto/ict-ticket-vocabulary';

const REPO_ROOT = join(__dirname, '../../..');
const read = (path: string) => readFileSync(join(REPO_ROOT, path), 'utf8');

const OWNED = [
  'BP-ICT-DEVICE-INVENTORY-001',
  'BP-ICT-INTEGRATION-ADMIN-001',
  'BP-ICT-SERVICE-INVENTORY-001',
  'BP-ICT-SUPPORT-AUTHORITY-001',
  'BP-ICT-SUPPORT-TICKET-001',
];

interface OpenApi {
  paths: Record<string, unknown>;
  components: { schemas: Record<string, { enum?: string[] }> };
}

// The shared gate takes 001..012; 013 is the applicability rule itself.
const CRITERIA = [...GLOBAL_AC_CELLS, 'BP_GLOBAL_AC_013'];

describe('ICT applicability entries and vocabulary', () => {
  it('feature 20 BP-GLOBAL-AC-013 FR-008: every owned row has one entry per global criterion, PENDING blocks it, and the backend ticket vocabulary reaches OpenAPI and both generated clients unchanged', () => {
    const lines = read('docs/product/PRODUCT_REQUIREMENT_REGISTER.csv').split(
      /\r?\n/,
    );
    const header = lines[0].split(',');
    expect(header.filter((c) => c.startsWith('BP_GLOBAL_AC_'))).toEqual(
      CRITERIA,
    );
    for (const id of OWNED) {
      const rows = lines.filter((line) => line.split(',')[3] === id);
      expect({ id, rows: rows.length }).toEqual({ id, rows: 1 });
      const columns = rows[0].split(',');
      const cells = Object.fromEntries(
        CRITERIA.map((cell) => [cell, columns[header.indexOf(cell)]]),
      );
      for (const value of Object.values(cells))
        expect(value).toMatch(/^(APPLIES|PENDING)$/);
      const verdict = evaluateActivationApplicability(cells);
      for (const cell of GLOBAL_AC_CELLS)
        if (cells[cell] === 'PENDING')
          expect(verdict.blockers).toContainEqual({ cell, reason: 'PENDING' });
    }
    expect(ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1).toEqual([]);

    const openapi = JSON.parse(read('backend/openapi.json')) as OpenApi;
    const vocabulary = [
      ['IctTicketStatus', 'ict_ticket_status', ICT_TICKET_STATUSES],
      ['IctTicketCategory', 'ict_ticket_category', ICT_TICKET_CATEGORIES],
      ['IctTicketPriority', 'ict_ticket_priority', ICT_TICKET_PRIORITIES],
    ] as const;
    for (const [schema, dartFile, values] of vocabulary) {
      expect(openapi.components.schemas[schema]?.enum).toEqual([...values]);
      const dart = read(`packages/dart-sdk/lib/src/model/${dartFile}.dart`);
      expect(
        [...dart.matchAll(/wireName: r'([^']+)'/g)].map((m) => m[1]),
      ).toEqual([...values]);
    }
    const operations = read('packages/shared/src/api/generated/operations.ts');
    const published = Object.keys(openapi.paths).filter((path) =>
      path.includes('/it-support/'),
    );
    expect(published.length).toBeGreaterThan(0);
    for (const path of published) expect(operations).toContain(path);
  });
});
