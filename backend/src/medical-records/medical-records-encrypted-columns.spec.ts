import { readFileSync } from 'fs';
import { join } from 'path';
import { EncryptionService } from '../common/encryption.service';

/**
 * Regression guard for the "Medical-record create/update 500s: AES-encrypted
 * blood_group/genotype/insurance_policy_number overflow their narrow VARCHAR
 * columns" audit finding (HIGH).
 *
 * MedicalRecordsEncryptionService.ENCRYPTED_FIELDS encrypts certain
 * student_medical_records fields at rest via EncryptionService.encrypt(), which
 * returns base64(IV[16] + authTag[16] + ciphertext). The shortest possible
 * ciphertext (empty/short plaintext) is already ~44+ characters, so any
 * encrypted column declared as a narrow @db.VarChar(n) overflows on write and
 * raises Postgres 22001 -> unhandled 500, silently discarding the medical
 * record. The unit tests that mock PrismaService never exercise the real column
 * width, so this guard asserts directly against schema.prisma instead.
 *
 * The fix widened blood_group / genotype / insurance_policy_number to plain
 * TEXT (no @db.VarChar) in
 * supabase/migrations/20260615000000_widen_student_medical_records_encrypted_columns.sql.
 * This test fails if any field that is encrypted at rest is re-narrowed to a
 * VarChar that cannot hold the AES ciphertext.
 */
describe('student_medical_records encrypted-column widths', () => {
  // Mirror of MedicalRecordsEncryptionService.ENCRYPTED_FIELDS — kept in sync so
  // the test breaks loudly if a new field is encrypted without widening its
  // column.
  const ENCRYPTED_FIELDS = [
    'blood_group',
    'known_allergies',
    'current_medications',
    'insurance_policy_number',
    'genotype',
    'medical_conditions',
    'disabilities',
    'insurance_provider',
    'emergency_medical_contact',
    'special_dietary_requirements',
  ] as const;

  const schema = readFileSync(
    join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
    'utf8',
  );

  /** Extract the body of `model student_medical_records { ... }`. */
  function medicalRecordsModelBody(): string {
    const match = schema.match(
      /model\s+student_medical_records\s*\{([\s\S]*?)\n\}/,
    );
    expect(match).not.toBeNull();
    return (match as RegExpMatchArray)[1];
  }

  /** Minimum on-disk length of an AES ciphertext (encrypt of empty string). */
  const minCiphertextLen = (() => {
    process.env.ENCRYPTION_KEY ??= 'test-encryption-key-at-least-32-chars-long';
    return new EncryptionService().encrypt('').length;
  })();

  it.each(ENCRYPTED_FIELDS)(
    'encrypted column %s is not a narrow VarChar that overflows ciphertext',
    (field) => {
      const body = medicalRecordsModelBody();
      const line = body
        .split('\n')
        .find((l) => new RegExp(`^\\s*${field}\\s`).test(l));
      expect(line).toBeDefined();

      const varcharMatch = (line as string).match(/@db\.VarChar\((\d+)\)/);
      if (varcharMatch) {
        // If a width is declared it MUST be able to hold the ciphertext.
        const width = Number(varcharMatch[1]);
        expect(width).toBeGreaterThanOrEqual(minCiphertextLen);
      }
      // Plain `String?` (TEXT) is always acceptable — this is the fixed state.
    },
  );

  it('blood_group / genotype / insurance_policy_number are plain TEXT (no VarChar)', () => {
    const body = medicalRecordsModelBody();
    for (const field of [
      'blood_group',
      'genotype',
      'insurance_policy_number',
    ]) {
      const line = body
        .split('\n')
        .find((l) => new RegExp(`^\\s*${field}\\s`).test(l)) as string;
      expect(line).toBeDefined();
      expect(line).not.toMatch(/@db\.VarChar/);
    }
  });

  it('a short blood-group ciphertext exceeds the old VarChar(5) width', () => {
    // Proves the failure mode the migration fixes: the encrypted form of a
    // 2-char blood group is far longer than the old 5-char column.
    process.env.ENCRYPTION_KEY ??= 'test-encryption-key-at-least-32-chars-long';
    const ciphertext = new EncryptionService().encrypt('O+');
    expect(ciphertext.length).toBeGreaterThan(5);
  });
});
