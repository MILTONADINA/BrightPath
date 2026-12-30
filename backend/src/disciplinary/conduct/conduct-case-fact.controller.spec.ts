import { BadRequestException } from '@nestjs/common';
import { ConductCaseFactController } from './conduct-case-fact.controller';

const req = (user: object | undefined) => ({ user }) as never;
const user = { tenant_id: 'tenant-1', sub: 'actor-1' };

describe('ConductCaseFactController', () => {
  const facts = { recordFact: jest.fn(), listFacts: jest.fn() };
  const controller = new ConductCaseFactController(facts as never);
  beforeEach(() => jest.resetAllMocks());

  it('records a fact for the authenticated tenant and actor', () => {
    facts.recordFact.mockReturnValue('recorded');
    const dto = { fact_kind: 'finding' } as never;
    expect(controller.recordFact('inc-1', dto, req(user))).toBe('recorded');
    expect(facts.recordFact).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      'inc-1',
      dto,
    );
  });

  it('refuses to record without a tenant claim', () => {
    expect(() =>
      controller.recordFact('inc-1', {} as never, req(undefined)),
    ).toThrow();
    expect(facts.recordFact).not.toHaveBeenCalled();
  });

  it('lists a known fact kind with the default limit', () => {
    facts.listFacts.mockReturnValue('page');
    expect(
      controller.listFacts(
        'inc-1',
        { fact_kind: 'finding' } as never,
        req(user),
      ),
    ).toBe('page');
    expect(facts.listFacts).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      'inc-1',
      'finding',
      50,
    );
  });

  it('passes an explicit limit through', () => {
    controller.listFacts(
      'inc-1',
      { fact_kind: 'sanction', limit: 7 } as never,
      req(user),
    );
    expect(facts.listFacts).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      'inc-1',
      'sanction',
      7,
    );
  });

  it('rejects an unknown fact kind before reading', () => {
    expect(() =>
      controller.listFacts('inc-1', { fact_kind: 'bogus' } as never, req(user)),
    ).toThrow(BadRequestException);
    expect(facts.listFacts).not.toHaveBeenCalled();
  });

  it('rejects an unauthenticated list', () => {
    expect(() =>
      controller.listFacts(
        'inc-1',
        { fact_kind: 'finding' } as never,
        req(undefined),
      ),
    ).toThrow();
  });
});
