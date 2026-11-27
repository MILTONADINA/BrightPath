/**
 * Feature 26 US-26.7 / BP-BLUEPRINT-0214-R05-AC-001 (BP-LEGAL-001): an
 * application/health/identity document cannot attach after confirm alone,
 * exposes no separate provider path, and every field and object declares
 * purpose, recipients, retention and a current-authority read.
 */
import { ErrorCode } from '../errors/error-codes';
import { FileCustodyState } from './file-custody-state';
import { JurisdictionMatrixEntry } from './jurisdiction-matrix.policy';
import { EvidenceRecord, EvidenceRequirement } from './evidence-gate.policy';
import {
  SENSITIVE_OBJECT_FIELD,
  SensitiveAttachmentRequest,
  SensitiveFieldDeclaration,
  classifySensitiveDocument,
  decideSensitiveDocumentAttachment,
} from './sensitive-document-attachment.policy';
import { assertConfirmDoesNotAttachSensitiveDocument } from '../../files/files-intent-confirm.helper';

const AT = new Date('2026-11-12T12:00:00Z');
const CONFIRMED_AT = new Date('2026-11-12T10:00:00Z');
const OBJECT_KEY = 'tenant-a/document/2026/obj.pdf';

const entry: JurisdictionMatrixEntry = {
  jurisdiction: 'KE',
  dataClass: 'document.health',
  version: 1,
  lawfulPurpose: 'school health care',
  controllerRole: 'school',
  processorRole: 'brightpath',
  basis: 'legal obligation',
  minimumFields: ['document_type'],
  residency: 'counsel-approved',
  transfer: 'none',
  rightsHandling: {
    access: 's',
    export: 's',
    correction: 's',
    objection: 's',
    erasure: 's',
  },
  retention: 'per matrix',
  legalHold: 'supersedes purge',
  backupTreatment: 'encrypted',
  incidentDeadline: 'counsel-approved',
  approver: 'counsel',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveUntil: null,
};
const requirement: EvidenceRequirement = {
  requirementId: 'health.legal',
  kind: 'LEGAL',
  subject: 't',
};
const evidence: EvidenceRecord = {
  requirementId: 'health.legal',
  kind: 'LEGAL',
  environment: 'PRODUCTION',
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validUntil: null,
  verified: true,
  healthy: true,
  revoked: false,
  subject: 't',
};

const declare = (field: string): SensitiveFieldDeclaration => ({
  field,
  purpose: 'school health care',
  recipients: ['school nurse'],
  retention: 'per matrix',
  currentAuthorityRead: 'clinic.record.read',
});

function request(
  over: Partial<SensitiveAttachmentRequest> = {},
): SensitiveAttachmentRequest {
  return {
    documentClass: 'HEALTH',
    principalId: 'nurse-1',
    objectKey: OBJECT_KEY,
    purpose: 'clinic.attach',
    custodyState: FileCustodyState.USABLE,
    confirmedAt: CONFIRMED_AT,
    attachmentAuthorization: {
      authorizationId: 'auth-1',
      principalId: 'nurse-1',
      objectKey: OBJECT_KEY,
      purpose: 'clinic.attach',
      issuedAt: new Date('2026-11-12T11:00:00Z'),
      expiresAt: new Date('2026-11-12T13:00:00Z'),
    },
    attachmentPayload: { fileId: 'f-1', document_type: 'immunization' },
    fields: ['document_type'],
    declarations: [declare(SENSITIVE_OBJECT_FIELD), declare('document_type')],
    jurisdiction: 'KE',
    matrixEntries: [entry],
    evidenceRequirements: [requirement],
    evidenceRecords: [evidence],
    at: AT,
    ...over,
  };
}

const defects = (r: SensitiveAttachmentRequest) =>
  decideSensitiveDocumentAttachment(r).defects.map((d) => d.defect);

describe('BP-BLUEPRINT-0214-R05-AC-001 sensitive document attachment', () => {
  it('allows attachment only with a fresh authorization, USABLE custody and full declarations', () => {
    expect(decideSensitiveDocumentAttachment(request())).toEqual({
      allowed: true,
      defects: [],
    });
  });

  it('refuses attachment after confirm alone', () => {
    expect(defects(request({ attachmentAuthorization: null }))).toContain(
      'CONFIRM_ALONE',
    );
  });

  it('refuses an authorization issued before (or at) confirmation', () => {
    const r = request();
    r.attachmentAuthorization = {
      ...r.attachmentAuthorization!,
      issuedAt: CONFIRMED_AT,
    };
    expect(defects(r)).toContain('AUTHORIZATION_NOT_AFTER_CONFIRM');
  });

  it('refuses an authorization for another principal, object or purpose, or one expired', () => {
    const base = request().attachmentAuthorization!;
    for (const auth of [
      { ...base, principalId: 'nurse-2' },
      { ...base, objectKey: 'tenant-a/document/2026/other.pdf' },
      { ...base, purpose: 'admissions.attach' },
    ]) {
      expect(defects(request({ attachmentAuthorization: auth }))).toContain(
        'AUTHORIZATION_MISMATCH',
      );
    }
    expect(
      defects(request({ attachmentAuthorization: { ...base, expiresAt: AT } })),
    ).toContain('AUTHORIZATION_EXPIRED');
  });

  it.each([
    FileCustodyState.QUARANTINED,
    FileCustodyState.CONFIRMED,
    FileCustodyState.REJECTED,
    null,
  ])('never attaches from custody state %s', (custodyState) => {
    expect(defects(request({ custodyState }))).toContain('NOT_USABLE');
  });

  it('refuses a payload exposing a separate provider path or signed URL', () => {
    expect(
      defects(request({ attachmentPayload: { path: OBJECT_KEY } })),
    ).toContain('PROVIDER_PATH_EXPOSED');
    expect(
      defects(
        request({
          attachmentPayload: {
            link: 'https://xyz.supabase.co/storage/v1/object/sign/uploads/x.pdf?token=abc',
          },
        }),
      ),
    ).toContain('PROVIDER_PATH_EXPOSED');
  });

  it('denies when any field or the object lacks purpose, recipients, retention or a current-authority read', () => {
    const missingObject = request({ declarations: [declare('document_type')] });
    expect(
      decideSensitiveDocumentAttachment(missingObject).defects,
    ).toContainEqual({
      defect: 'DECLARATION_MISSING',
      field: SENSITIVE_OBJECT_FIELD,
    });
    for (const broken of [
      { purpose: '' },
      { recipients: [] as string[] },
      { retention: ' ' },
      { currentAuthorityRead: '' },
    ]) {
      const r = request({
        declarations: [
          declare(SENSITIVE_OBJECT_FIELD),
          { ...declare('document_type'), ...broken },
        ],
      });
      expect(decideSensitiveDocumentAttachment(r).defects).toContainEqual({
        defect: 'DECLARATION_MISSING',
        field: 'document_type',
      });
    }
  });

  it('denies without an effective matrix entry or with an evidence defect', () => {
    expect(defects(request({ jurisdiction: null }))).toContain(
      'NO_MATRIX_ENTRY',
    );
    expect(defects(request({ matrixEntries: [] }))).toContain(
      'NO_MATRIX_ENTRY',
    );
    expect(
      defects(request({ evidenceRecords: [{ ...evidence, revoked: true }] })),
    ).toContain('EVIDENCE_DEFECT');
  });

  it('classifies application, health and identity entity types; others are not sensitive here', () => {
    expect(classifySensitiveDocument('admission_application')).toBe(
      'APPLICATION',
    );
    expect(classifySensitiveDocument('Health_Record')).toBe('HEALTH');
    expect(classifySensitiveDocument('passport')).toBe('IDENTITY');
    expect(classifySensitiveDocument('student')).toBeNull();
    expect(classifySensitiveDocument('__proto__')).toBeNull();
  });

  it('the files confirm path refuses a sensitive entity binding', () => {
    for (const entityType of [
      'application',
      'medical_record',
      'birth_certificate',
    ]) {
      expect(() =>
        assertConfirmDoesNotAttachSensitiveDocument(entityType),
      ).toThrow(
        expect.objectContaining({
          code: ErrorCode.FILE_ATTACHMENT_AUTHORIZATION_REQUIRED,
        }),
      );
    }
  });
});
