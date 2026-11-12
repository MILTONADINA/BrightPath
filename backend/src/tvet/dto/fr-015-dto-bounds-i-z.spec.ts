/**
 * Feature 79 FR-015 (group g2): every validated string in the DTOs of the
 * modules institution..users carries @MaxLength, every array @ArrayMaxSize,
 * every nested object @ValidateNested with @Type, and every page size
 * @Max(<=100). Proven through the same AST inventory the FR-001 ratchet uses,
 * so a new unbounded field in these modules fails here even before the
 * shared baseline is consulted.
 */
import * as path from 'path';
import {
  dtoBoundFindings,
  listSourceFiles,
} from '../../common/security-content/route-inventory.helper';

const SRC = path.resolve(__dirname, '..', '..');
const MODULES = [
  'institution',
  'integrations',
  'lms',
  'logs',
  'misc',
  'notifications',
  'offline',
  'organization',
  'owner',
  'parents',
  'platform',
  'staff',
  'students',
  'sync',
  'teacher',
  'timetable',
  'transport',
  'tvet',
  'university',
  'users',
];

describe('FR-015 DTO bounds (modules i..z)', () => {
  const dtos = MODULES.flatMap((m) =>
    listSourceFiles(path.join(SRC, m), /\.dtos?\.ts$/),
  );

  it('scans the DTO files of every listed module', () => {
    expect(dtos.length).toBeGreaterThan(MODULES.length);
  });

  it('has no unbounded string, array, nested object or page size', () => {
    expect(dtoBoundFindings(dtos, SRC).map((f) => f.fingerprint)).toEqual([]);
  });
});
