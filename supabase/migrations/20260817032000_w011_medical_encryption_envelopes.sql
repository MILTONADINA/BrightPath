-- W011: every medical fact is stored in a typed, authenticated application
-- envelope. Version 0 markers let the blocking application backfill distinguish
-- legacy plaintext from legacy AES-GCM values without serving ambiguous bytes.
ALTER TABLE public.student_medical_records
  ADD COLUMN IF NOT EXISTS encryption_version smallint NOT NULL DEFAULT 0;

ALTER TABLE public.student_medical_records
  ALTER COLUMN insurance_provider TYPE text,
  ALTER COLUMN emergency_medical_contact TYPE text;

UPDATE public.student_medical_records
SET
  blood_group = CASE
    WHEN blood_group IS NULL OR blood_group LIKE 'bp%:v_:%' THEN blood_group
    ELSE 'bplegacy:v0:s:' || blood_group END,
  genotype = CASE
    WHEN genotype IS NULL OR genotype LIKE 'bp%:v_:%' THEN genotype
    ELSE 'bplegacy:v0:s:' || genotype END,
  known_allergies = CASE
    WHEN known_allergies IS NULL OR known_allergies LIKE 'bp%:v_:%' THEN known_allergies
    ELSE 'bplegacy:v0:s:' || known_allergies END,
  current_medications = CASE
    WHEN current_medications IS NULL OR current_medications LIKE 'bp%:v_:%' THEN current_medications
    ELSE 'bplegacy:v0:s:' || current_medications END,
  insurance_policy_number = CASE
    WHEN insurance_policy_number IS NULL OR insurance_policy_number LIKE 'bp%:v_:%'
      THEN insurance_policy_number
    ELSE 'bplegacy:v0:s:' || insurance_policy_number END,
  medical_conditions = CASE
    WHEN medical_conditions IS NULL OR medical_conditions LIKE 'bp%:v_:%' THEN medical_conditions
    ELSE 'bpplain:v0:s:' || medical_conditions END,
  disabilities = CASE
    WHEN disabilities IS NULL OR disabilities LIKE 'bp%:v_:%' THEN disabilities
    ELSE 'bpplain:v0:s:' || disabilities END,
  insurance_provider = CASE
    WHEN insurance_provider IS NULL OR insurance_provider LIKE 'bp%:v_:%' THEN insurance_provider
    ELSE 'bpplain:v0:s:' || insurance_provider END,
  emergency_medical_contact = CASE
    WHEN emergency_medical_contact IS NULL OR emergency_medical_contact LIKE 'bp%:v_:%'
      THEN emergency_medical_contact
    ELSE 'bpplain:v0:s:' || emergency_medical_contact END,
  special_dietary_requirements = CASE
    WHEN special_dietary_requirements IS NULL OR special_dietary_requirements LIKE 'bp%:v_:%'
      THEN special_dietary_requirements
    ELSE 'bpplain:v0:s:' || special_dietary_requirements END,
  immunization_status = CASE
    WHEN immunization_status IS NULL THEN NULL
    WHEN jsonb_typeof(immunization_status) = 'string'
      AND trim(both '"' from immunization_status::text) LIKE 'bp%:v_:%'
      THEN immunization_status
    ELSE to_jsonb('bpplain:v0:j:' || immunization_status::text)
  END
WHERE encryption_version = 0;

ALTER TABLE public.student_medical_records
  DROP CONSTRAINT IF EXISTS chk_student_medical_encryption_version,
  ADD CONSTRAINT chk_student_medical_encryption_version
    CHECK (encryption_version IN (0, 1));
