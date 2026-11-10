import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RecognitionScope } from './lms-analytics-recognition.helper';
import {
  RecognitionDefinitionDraft,
  RecognitionDefinitionDraftInput,
  approvalDenial,
  buildRecognitionDefinitionDraft,
} from './recognition-definition.helper';

export interface RecognitionDefinitionRecord {
  id: string;
  createdBy: string;
  approvedBy: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  criteriaKind: string;
  altText: string;
  consentRef: string;
}

/**
 * Persistence port for recognition definitions (FR-008). Every method takes
 * the tenant and school-leaf scope and predicates on both.
 */
export interface RecognitionDefinitionStore {
  insertDefinition(
    scope: RecognitionScope,
    id: string,
    draft: RecognitionDefinitionDraft,
  ): Promise<void>;
  findDefinition(
    scope: RecognitionScope,
    definitionId: string,
  ): Promise<RecognitionDefinitionRecord | null>;
  /** Compare-and-set from unapproved; false when already approved. */
  approveDefinition(
    scope: RecognitionScope,
    definitionId: string,
    approverId: string,
    now: Date,
  ): Promise<boolean>;
}

export const RECOGNITION_DEFINITION_STORE = Symbol(
  'RECOGNITION_DEFINITION_STORE',
);

@Injectable()
export class RecognitionDefinitionsService {
  constructor(
    @Inject(RECOGNITION_DEFINITION_STORE)
    private readonly store: RecognitionDefinitionStore,
  ) {}

  /**
   * Creates an unapproved definition. Activation flags such as `is_public`
   * are rejected by the controller before this point; the draft carries no
   * approval, so a created definition cannot publish anything (FR-008).
   */
  async createDefinition(
    scope: RecognitionScope,
    actorId: string,
    input: Omit<RecognitionDefinitionDraftInput, 'createdBy'>,
  ): Promise<{ definitionId: string; versionNo: number }> {
    const draft = buildRecognitionDefinitionDraft({
      ...input,
      createdBy: actorId,
    });
    const id = randomUUID();
    await this.store.insertDefinition(scope, id, draft);
    return { definitionId: id, versionNo: draft.versionNo };
  }

  /**
   * Approves a definition as a different actor from its creator (FR-008
   * separation of duties). The approval is a compare-and-set, so a second
   * approval of the same definition is a conflict.
   */
  async approveDefinition(
    scope: RecognitionScope,
    approverId: string,
    definitionId: string,
    now: Date,
  ): Promise<{ definitionId: string }> {
    const definition = await this.store.findDefinition(scope, definitionId);
    if (!definition) {
      throw new NotFoundException({
        code: 'RECOGNITION.DEFINITION.NOT_FOUND',
      });
    }
    const denied = approvalDenial(definition.createdBy, approverId);
    if (denied) throw new ForbiddenException({ code: denied });
    if (definition.approvedBy !== null) {
      throw new ConflictException({
        code: 'RECOGNITION.DEFINITION.ALREADY_APPROVED',
      });
    }
    const approved = await this.store.approveDefinition(
      scope,
      definitionId,
      approverId,
      now,
    );
    if (!approved) {
      throw new ConflictException({
        code: 'RECOGNITION.DEFINITION.ALREADY_APPROVED',
      });
    }
    return { definitionId };
  }
}
