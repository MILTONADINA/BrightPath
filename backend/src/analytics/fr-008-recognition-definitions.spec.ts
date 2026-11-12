import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  RecognitionDefinitionRecord,
  RecognitionDefinitionStore,
  RecognitionDefinitionsService,
} from './recognition-definitions.service';
import {
  RecognitionDefinitionDraft,
  findActivationFlags,
} from './recognition-definition.helper';
import { RecognitionScope } from './lms-analytics-recognition.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const CREATOR = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const SCOPE: RecognitionScope = { tenantId: TENANT, organizationId: ORG };
const NOW = new Date('2026-11-10T09:00:00Z');

class FakeDefinitionStore implements RecognitionDefinitionStore {
  rows: Array<
    RecognitionDefinitionRecord & { tenantId: string; orgId: string }
  > = [];

  private inScope(
    scope: RecognitionScope,
    row: { tenantId: string; orgId: string },
  ) {
    return (
      row.tenantId === scope.tenantId && row.orgId === scope.organizationId
    );
  }

  async insertDefinition(
    scope: RecognitionScope,
    id: string,
    draft: RecognitionDefinitionDraft,
  ): Promise<void> {
    this.rows.push({
      id,
      tenantId: scope.tenantId,
      orgId: scope.organizationId,
      createdBy: draft.createdBy,
      approvedBy: null,
      effectiveFrom: draft.effectiveFrom,
      effectiveTo: draft.effectiveTo,
      criteriaKind: draft.criteriaKind,
      altText: draft.altText,
      consentRef: draft.consentRef,
    });
  }

  async findDefinition(scope: RecognitionScope, definitionId: string) {
    const row = this.rows.find(
      (r) => r.id === definitionId && this.inScope(scope, r),
    );
    return row ? { ...row } : null;
  }

  async approveDefinition(
    scope: RecognitionScope,
    definitionId: string,
    approverId: string,
  ): Promise<boolean> {
    const row = this.rows.find(
      (r) => r.id === definitionId && this.inScope(scope, r),
    );
    if (!row || row.approvedBy !== null) return false;
    row.approvedBy = approverId;
    return true;
  }
}

function validInput() {
  return {
    code: 'reading-champion',
    criteria: { minimumBooks: 5 },
    criteriaKind: 'milestone',
    audience: 'learner_and_authorised_staff',
    altText: 'Gold badge with an open book',
    correctionRule: 'corrections append a new version',
    consentRef: 'consent-2026-term1',
    effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    effectiveTo: null,
  };
}

describe('FR-008 recognition definitions', () => {
  let store: FakeDefinitionStore;
  let service: RecognitionDefinitionsService;

  beforeEach(() => {
    store = new FakeDefinitionStore();
    service = new RecognitionDefinitionsService(store);
  });

  it('FR-008 creates an unapproved, accessible definition with a server-set creator', async () => {
    const created = await service.createDefinition(SCOPE, CREATOR, {
      ...validInput(),
      // The client cannot choose the creator; the verified actor is used.
      criteria: { minimumBooks: 5 },
    });
    expect(created.versionNo).toBe(1);
    const row = store.rows[0];
    expect(row.createdBy).toBe(CREATOR);
    expect(row.approvedBy).toBeNull();
    expect(row.altText).toBe('Gold badge with an open book');
  });

  it('FR-008 refuses a blank alt text, correction rule or consent contract', async () => {
    for (const field of ['altText', 'correctionRule', 'consentRef'] as const) {
      await expect(
        service.createDefinition(SCOPE, CREATOR, {
          ...validInput(),
          [field]: '   ',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(store.rows).toHaveLength(0);
  });

  it('FR-008 refuses an audience outside the learner and authorised staff', async () => {
    await expect(
      service.createDefinition(SCOPE, CREATOR, {
        ...validInput(),
        audience: 'public',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('FR-008 refuses a window that ends before it starts', async () => {
    await expect(
      service.createDefinition(SCOPE, CREATOR, {
        ...validInput(),
        effectiveTo: new Date('2026-10-01T00:00:00Z'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('FR-008 detects mutable activation flags such as is_public in a request body', () => {
    const body = {
      ...validInput(),
      is_public: true,
      Optional: true,
      nested: { isPublic: true },
    };
    expect(findActivationFlags(body)).toEqual(
      expect.arrayContaining(['is_public', 'Optional']),
    );
    expect(findActivationFlags(validInput())).toEqual([]);
  });

  it('FR-008 approval requires a different actor from the creator', async () => {
    const { definitionId } = await service.createDefinition(
      SCOPE,
      CREATOR,
      validInput(),
    );
    await expect(
      service.approveDefinition(SCOPE, CREATOR, definitionId, NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await service.approveDefinition(SCOPE, APPROVER, definitionId, NOW);
    expect(store.rows[0].approvedBy).toBe(APPROVER);
  });

  it('FR-008 a second approval of the same definition is a conflict', async () => {
    const { definitionId } = await service.createDefinition(
      SCOPE,
      CREATOR,
      validInput(),
    );
    await service.approveDefinition(SCOPE, APPROVER, definitionId, NOW);
    await expect(
      service.approveDefinition(SCOPE, APPROVER, definitionId, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-008 a definition in another tenant or school is not found', async () => {
    const { definitionId } = await service.createDefinition(
      SCOPE,
      CREATOR,
      validInput(),
    );
    await expect(
      service.approveDefinition(
        { tenantId: OTHER_TENANT, organizationId: ORG },
        APPROVER,
        definitionId,
        NOW,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.rows[0].approvedBy).toBeNull();
  });
});
