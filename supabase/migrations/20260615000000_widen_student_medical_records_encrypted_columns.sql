-- Widen the AES-encrypted columns of public.student_medical_records to TEXT.
--
-- Audit finding (HIGH, DTO/schema column-drift dead-write):
-- MedicalRecordsEncryptionService.ENCRYPTED_FIELDS encrypts blood_group,
-- genotype and insurance_policy_number at rest. EncryptionService.encrypt()
-- returns base64(IV[16] + authTag[16] + ciphertext), i.e. a value at least
-- ceil((32 + plaintextLen) / 3) * 4 characters long. Even a 2-char blood group
-- like 'O+' encrypts to a ~48-char ciphertext.
--
-- The columns, however, kept the plaintext widths from the baseline schema:
--   blood_group              VARCHAR(5)
--   genotype                 VARCHAR(5)
--   insurance_policy_number  VARCHAR(100)
-- so writing the ciphertext raised Postgres 22001
-- ("value too long for type character varying(5)") on the very first
-- POST /medical-records or PATCH that filled the Blood Group / Genotype
-- dropdown — the two most common nurse/admin medical fields. The record was
-- never saved; the error surfaced as an unhandled 500. The existing unit tests
-- never caught it because they mock PrismaService, so the real column width is
-- never exercised.
--
-- Fix: widen the three encrypted columns to TEXT, mirroring the sibling
-- public.medical_records table whose blood_group / genotype /
-- insurance_policy_number are already TEXT (baseline migration). The other
-- columns of this table (insurance_provider, emergency_medical_contact) are NOT
-- in ENCRYPTED_FIELDS and keep their VARCHAR widths.
--
-- Idempotent: TYPE text is a no-op if a column is already TEXT, and TEXT is a
-- non-narrowing widening of VARCHAR so no data is lost or truncated.

ALTER TABLE "public"."student_medical_records"
  ALTER COLUMN "blood_group" TYPE text,
  ALTER COLUMN "genotype" TYPE text,
  ALTER COLUMN "insurance_policy_number" TYPE text;
