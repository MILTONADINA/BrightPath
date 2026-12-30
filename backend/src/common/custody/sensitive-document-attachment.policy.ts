/**
 * Feature 26 US-26.7 / BP-BLUEPRINT-0214-R05-AC-001 (BP-LEGAL-001).
 *
 * An application, health or identity document cannot attach after confirm
 * alone. Confirmation only lands exact bytes in quarantine (FR-014); a scan
 * makes them USABLE; attaching them to a record needs a NEW attachment
 * authorization issued for that principal, object and purpose after confirm.
 * The attachment exposes no separate provider path (no bucket key, no signed
 * URL), and every field and object carries a declared purpose, recipients,
 * retention and a current-authority read. A missing declaration denies.
 *
 * Every input defaults to refusal: no matrix entry, an evidence defect, an
 * unknown custody state or an undeclared field each deny on their own.
 */
import { FileCustodyState, transitionFile } from './file-custody-state';
import {
  JurisdictionMatrixEntry,
  resolveMatrixEntry,
} from './jurisdiction-matrix.policy';
import {
  EvidenceRecord,
  EvidenceRequirement,
  evaluateEvidenceGate,
} from './evidence-gate.policy';
import { scanForAuthorityBearingUrls } from '../../storage/storage-transfer.helper';

export type SensitiveDocumentClass = 'APPLICATION' | 'HEALTH' | 'IDENTITY';

/**
 * Entity types that name an application, health or identity document. The
 * list is closed: an entity type not named here is not treated as sensitive
 * by this policy (other policies still apply), and adding one is a reviewed
 * change, never a runtime input.
 */
const SENSITIVE_ENTITY_TYPES: Readonly<Record<string, SensitiveDocumentClass>> =
  Object.freeze({
    application: 'APPLICATION',
    admission_application: 'APPLICATION',
    enrollment_application: 'APPLICATION',
    health_record: 'HEALTH',
    medical_record: 'HEALTH',
    clinic_visit: 'HEALTH',
    immunization_record: 'HEALTH',
    identity_document: 'IDENTITY',
    id_document: 'IDENTITY',
    birth_certificate: 'IDENTITY',
    passport: 'IDENTITY',
  });

export function classifySensitiveDocument(
  entityType: string | null | undefined,
): SensitiveDocumentClass | null {
  if (!entityType) return null;
  const key = entityType.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(SENSITIVE_ENTITY_TYPES, key)
    ? SENSITIVE_ENTITY_TYPES[key]
    : null;
}

/** Matrix data class a sensitive document is evaluated under. */
export function sensitiveDocumentDataClass(c: SensitiveDocumentClass): string {
  return `document.${c.toLowerCase()}`;
}

/** Declaration every field AND the object itself must carry. */
export interface SensitiveFieldDeclaration {
  /** Field name, or `$object` for the stored object itself. */
  field: string;
  purpose: string;
  recipients: readonly string[];
  retention: string;
  /** Identifier of the read that re-checks CURRENT authority at access time. */
  currentAuthorityRead: string;
}

export const SENSITIVE_OBJECT_FIELD = '$object';

/** A fresh authorization to attach this exact object, issued after confirm. */
export interface AttachmentAuthorization {
  authorizationId: string;
  principalId: string;
  objectKey: string;
  purpose: string;
  issuedAt: Date;
  expiresAt: Date;
}

export interface SensitiveAttachmentRequest {
  documentClass: SensitiveDocumentClass;
  principalId: string;
  objectKey: string;
  purpose: string;
  /** Custody state read from the record; null = unknown (legacy). */
  custodyState: FileCustodyState | null;
  confirmedAt: Date | null;
  attachmentAuthorization: AttachmentAuthorization | null;
  /** The attachment payload as it would be stored/returned. */
  attachmentPayload: unknown;
  /** Fields the attachment stores, excluding the object itself. */
  fields: readonly string[];
  declarations: readonly SensitiveFieldDeclaration[];
  jurisdiction: string | null;
  matrixEntries: readonly JurisdictionMatrixEntry[];
  evidenceRequirements: readonly EvidenceRequirement[];
  evidenceRecords: readonly EvidenceRecord[];
  at: Date;
}

export type SensitiveAttachmentDefect =
  | 'CONFIRM_ALONE'
  | 'AUTHORIZATION_NOT_AFTER_CONFIRM'
  | 'AUTHORIZATION_MISMATCH'
  | 'AUTHORIZATION_EXPIRED'
  | 'NOT_USABLE'
  | 'PROVIDER_PATH_EXPOSED'
  | 'DECLARATION_MISSING'
  | 'NO_MATRIX_ENTRY'
  | 'EVIDENCE_DEFECT';

export interface SensitiveAttachmentDecision {
  allowed: boolean;
  defects: { defect: SensitiveAttachmentDefect; field?: string }[];
}

function declarationComplete(
  d: SensitiveFieldDeclaration | undefined,
): boolean {
  return Boolean(
    d &&
    d.purpose?.trim() &&
    d.retention?.trim() &&
    d.currentAuthorityRead?.trim() &&
    Array.isArray(d.recipients) &&
    d.recipients.length > 0 &&
    d.recipients.every((r) => typeof r === 'string' && r.trim() !== ''),
  );
}

function authorizationDefects(
  req: SensitiveAttachmentRequest,
): SensitiveAttachmentDecision['defects'] {
  const auth = req.attachmentAuthorization;
  if (!auth) return [{ defect: 'CONFIRM_ALONE' }];
  const out: SensitiveAttachmentDecision['defects'] = [];
  if (
    !req.confirmedAt ||
    auth.issuedAt.getTime() <= req.confirmedAt.getTime()
  ) {
    out.push({ defect: 'AUTHORIZATION_NOT_AFTER_CONFIRM' });
  }
  if (
    auth.principalId !== req.principalId ||
    auth.objectKey !== req.objectKey ||
    auth.purpose !== req.purpose
  ) {
    out.push({ defect: 'AUTHORIZATION_MISMATCH' });
  }
  if (auth.expiresAt.getTime() <= req.at.getTime()) {
    out.push({ defect: 'AUTHORIZATION_EXPIRED' });
  }
  return out;
}

/** Decide whether a sensitive document may attach. Deny by default. */
export function decideSensitiveDocumentAttachment(
  req: SensitiveAttachmentRequest,
): SensitiveAttachmentDecision {
  const defects = authorizationDefects(req);

  // Attachment is the USABLE -> ATTACHED edge only; quarantine, a failed scan
  // or an unknown state can never attach.
  if (
    req.custodyState === null ||
    !transitionFile(req.custodyState, 'ATTACHMENT_AUTHORIZED').ok
  ) {
    defects.push({ defect: 'NOT_USABLE' });
  }

  // No separate provider path: neither a bucket key nor a signed URL may ride
  // along in what is stored or returned for the attachment.
  const scan = scanForAuthorityBearingUrls(req.attachmentPayload);
  const payloadText = JSON.stringify(req.attachmentPayload ?? null);
  if (!scan.clean || (req.objectKey && payloadText.includes(req.objectKey))) {
    defects.push({ defect: 'PROVIDER_PATH_EXPOSED' });
  }

  const byField = new Map(req.declarations.map((d) => [d.field, d]));
  for (const field of [SENSITIVE_OBJECT_FIELD, ...req.fields]) {
    if (!declarationComplete(byField.get(field))) {
      defects.push({ defect: 'DECLARATION_MISSING', field });
    }
  }

  const entry = req.jurisdiction
    ? resolveMatrixEntry(
        req.matrixEntries,
        req.jurisdiction,
        sensitiveDocumentDataClass(req.documentClass),
        req.at,
      )
    : null;
  if (!entry) defects.push({ defect: 'NO_MATRIX_ENTRY' });

  const gate = evaluateEvidenceGate(
    `file.attach.${req.documentClass.toLowerCase()}`,
    req.evidenceRequirements,
    req.evidenceRecords,
    req.at,
  );
  if (!gate.newEffectsAllowed) defects.push({ defect: 'EVIDENCE_DEFECT' });

  return { allowed: defects.length === 0, defects };
}

/**
 * The confirm call itself never carries an attachment authorization, so a
 * sensitive entity binding on confirm is always refused: the bytes may still
 * be reserved and confirmed unattached, and attachment is a later, separately
 * authorized transition. Returns the class when the binding must be refused.
 */
export function sensitiveBindingRefusedOnConfirm(
  entityType: string | null | undefined,
): SensitiveDocumentClass | null {
  return classifySensitiveDocument(entityType);
}
