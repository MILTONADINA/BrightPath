import { BadRequestException, NotFoundException } from '@nestjs/common';
import { InstitutionRulesAccreditorsController } from './institution-rules-accreditors.controller';
import { InstitutionRulesProgrammesController } from './institution-rules-programmes.controller';
import type { InstitutionRulesRequest } from './institution-rules-scope.helper';

const ORG = '8bf0ba5b-dc3d-4a7b-8f4a-0a1b2c3d4e5f';
const ID = '11111111-1111-4111-8111-111111111111';
const ctx = { tenantId: 't1', userId: 'u1', organizationId: ORG };
const req = (
  headers: InstitutionRulesRequest['headers'] = { 'idempotency-key': 'k' },
): InstitutionRulesRequest => ({
  user: { sub: 'u1', tenant_id: 't1' },
  headers,
  institutionRulesScope: { tenantId: 't1', organizationIds: [ORG] },
});
const svc = (...names: string[]) =>
  Object.fromEntries(names.map((n) => [n, jest.fn().mockResolvedValue({ n })]));
const query = { organization_id: ORG, limit: 5 };
const body = {
  organization_id: ORG,
  intent_id: ID,
  base_version_no: 0,
  source_document_ref: 'd',
};

describe('InstitutionRulesAccreditorsController', () => {
  const vocab = svc('appendVersion', 'listForAccreditor', 'listAll');
  const reg = svc('appendVersion', 'listAll');
  const c = new InstitutionRulesAccreditorsController(
    vocab as never,
    reg as never,
  );
  beforeEach(() => jest.clearAllMocks());

  it('appends a vocabulary version with the scoped context', async () => {
    await c.appendVocabulary(req(), ID, body as never);
    expect(vocab.appendVersion).toHaveBeenCalledWith(ctx, ID, body);
  });
  it('requires Idempotency-Key and a granted leaf before any service call', async () => {
    expect(() => c.appendVocabulary(req({}), ID, body as never)).toThrow(
      BadRequestException,
    );
    expect(() => c.appendRegulator(req({}), ID, body as never)).toThrow(
      BadRequestException,
    );
    const foreign = {
      ...req(),
      institutionRulesScope: { tenantId: 't1', organizationIds: ['x'] },
    };
    expect(() => c.appendVocabulary(foreign, ID, body as never)).toThrow(
      NotFoundException,
    );
    expect(() => c.listAllVocabulary(foreign, query)).toThrow(
      NotFoundException,
    );
    expect(vocab.appendVersion).not.toHaveBeenCalled();
    expect(reg.appendVersion).not.toHaveBeenCalled();
  });
  it('lists vocabulary history and the leaf-wide selector', async () => {
    await c.listVocabulary(req(), ID, query);
    expect(vocab.listForAccreditor).toHaveBeenCalledWith(ctx, ID, query);
    await c.listAllVocabulary(req(), query);
    expect(vocab.listAll).toHaveBeenCalledWith(ctx, query);
  });
  it('appends and lists regulator authority versions', async () => {
    await c.appendRegulator(req(), ID, body as never);
    expect(reg.appendVersion).toHaveBeenCalledWith(ctx, ID, body);
    await c.listRegulators(req(), query);
    expect(reg.listAll).toHaveBeenCalledWith(ctx, query);
  });
});

describe('InstitutionRulesProgrammesController', () => {
  const cert = svc('appendVersion', 'listForProgramme');
  const cur = svc('appendVersion', 'listForProgramme');
  const c = new InstitutionRulesProgrammesController(
    cert as never,
    cur as never,
  );
  beforeEach(() => jest.clearAllMocks());

  it('certification append and list pass scoped context', async () => {
    await c.appendCertification(req(), ID, body as never);
    expect(cert.appendVersion).toHaveBeenCalledWith(ctx, ID, body);
    await c.listCertification(req(), ID, query);
    expect(cert.listForProgramme).toHaveBeenCalledWith(ctx, ID, query);
  });
  it('curriculum append and list pass scoped context', async () => {
    await c.appendCurriculum(req(), ID, body as never);
    expect(cur.appendVersion).toHaveBeenCalledWith(ctx, ID, body);
    await c.listCurriculum(req(), ID, query);
    expect(cur.listForProgramme).toHaveBeenCalledWith(ctx, ID, query);
  });
  it('appends reject a missing Idempotency-Key and ungranted leaves', () => {
    expect(() => c.appendCertification(req({}), ID, body as never)).toThrow(
      BadRequestException,
    );
    expect(() => c.appendCurriculum(req({}), ID, body as never)).toThrow(
      BadRequestException,
    );
    const foreign = { ...req(), institutionRulesScope: undefined };
    expect(() => c.listCurriculum(foreign, ID, query)).toThrow(
      NotFoundException,
    );
    expect(() => c.listCertification(foreign, ID, query)).toThrow(
      NotFoundException,
    );
    expect(cert.appendVersion).not.toHaveBeenCalled();
    expect(cur.appendVersion).not.toHaveBeenCalled();
  });
});
