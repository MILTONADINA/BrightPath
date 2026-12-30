import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import { LibraryFineAppealsController } from './library-fine-appeals.controller';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';

/** INV-CONTRACT-023: fine-policy publish, appeal filing and decision return the row they write or re-read. */
const FINE = shapeUuid('library_fines.id');

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(LibraryFineAppealsController, handler, body),
  );
}

async function policyScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryFineAppealsService(fake.client);
  const data = {
    organization_id: SHAPE_ORG,
    currency: 'KES',
    max_amount_per_source: '1500.00',
    appeal_window_days: 14,
    late_appeal_rule: 'refuse' as const,
    intent_id: shapeUuid('fine-policy-intent'),
  };
  fake.queue('library_fine_policy_versions.findFirst', null);
  const first = await service.publishPolicy(data, SHAPE_TENANT, LIBRARIAN);
  replayLastIntent(fake);
  fake.queue(
    'library_fine_policy_versions.findFirst',
    () => fake.created.library_fine_policy_versions[0],
  );
  const replay = await service.publishPolicy(data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_fine_policy_versions).toHaveLength(1);
  return mismatches('publishPolicy', [first, replay]);
}

async function appealScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryFineAppealsService(fake.client);
  const data = {
    reason: 'The book was returned on time at the branch desk',
    intent_id: shapeUuid('fine-appeal-intent'),
  };
  const fineSchool = {
    library_borrowings: {
      library_books: null,
      library_copies: { organization_id: SHAPE_ORG },
    },
  };
  fake.queue(
    'library_fines.findFirst',
    fineSchool,
    schemaRow('library_fines', mode, {
      id: FINE,
      status: 'pending',
      policy_version_id: shapeUuid('library_fine_policy_versions.id'),
      assessed_on: new Date(),
    }),
  );
  fake.queue(
    'library_fine_policy_versions.findFirst',
    schemaRow('library_fine_policy_versions', mode, {
      appeal_window_days: 14,
      late_appeal_rule: 'refuse',
    }),
  );
  fake.queue('library_fine_appeals.findFirst', null);
  const first = await service.fileAppeal(FINE, data, SHAPE_TENANT, LIBRARIAN);
  fake.queue('library_fines.findFirst', fineSchool);
  replayLastIntent(fake);
  fake.queue(
    'library_fine_appeals.findFirst',
    () => fake.created.library_fine_appeals[0],
  );
  const replay = await service.fileAppeal(FINE, data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_fine_appeals).toHaveLength(1);
  return mismatches('fileAppeal', [first, replay]);
}

async function decisionScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryFineAppealsService(fake.client);
  const appealId = shapeUuid('library_fine_appeals.id');
  const data = {
    outcome: 'upheld' as const,
    reason: 'The loan record shows the book was returned late',
    intent_id: shapeUuid('fine-decision-intent'),
  };
  // The appeal, then the fine (assessed and filed by others) and the re-read.
  fake.queue(
    'library_fines.findFirst',
    schemaRow('library_fines', mode, { status: 'disputed' }),
  );
  const first = await service.decideAppeal(
    appealId,
    data,
    SHAPE_TENANT,
    LIBRARIAN,
  );
  replayLastIntent(fake);
  const replay = await service.decideAppeal(
    appealId,
    data,
    SHAPE_TENANT,
    LIBRARIAN,
  );
  expect(fake.created.library_intents).toHaveLength(1);
  return mismatches('decideAppeal', [first, replay]);
}

describe('INV-CONTRACT-023 library fine responses match their published DTOs', () => {
  it('publishPolicy: the published fine policy version and its intent replay', async () => {
    expect(await forEachRowMode(policyScenario)).toEqual([]);
  });

  it('fileAppeal: the filed appeal and its intent replay', async () => {
    expect(await forEachRowMode(appealScenario)).toEqual([]);
  });

  it('decideAppeal: the decided appeal and its intent replay', async () => {
    expect(await forEachRowMode(decisionScenario)).toEqual([]);
  });
});
