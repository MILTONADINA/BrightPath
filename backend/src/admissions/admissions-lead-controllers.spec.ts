import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsLeadHistoryController } from './admissions-lead-history.controller';
import { AdmissionsWithdrawalController } from './admissions-withdrawal.controller';
import { AdmissionsOfferResponseController } from './admissions-offer-response.controller';

const req = { user: { tenant_id: 't1', sub: 'a1' } } as never;
const anon = { user: undefined } as never;
const dto = { marker: 1 } as never;

describe('admissions lead, withdrawal and offer-response controllers', () => {
  beforeEach(() => jest.resetAllMocks());

  describe('AdmissionsLeadController', () => {
    const followUps = { record: jest.fn() };
    const conversions = { convert: jest.fn() };
    const inbox = { list: jest.fn() };
    const c = new AdmissionsLeadController(
      followUps as never,
      conversions as never,
      inbox as never,
    );

    it('lists the inbox for the tenant and actor', () => {
      inbox.list.mockReturnValue('page');
      expect(c.list(req, dto)).toBe('page');
      expect(inbox.list).toHaveBeenCalledWith('t1', 'a1', dto);
    });
    it('records a follow-up with the actor as author', () => {
      followUps.record.mockReturnValue('fu');
      expect(c.recordFollowUp(req, 'lead-1', dto)).toBe('fu');
      expect(followUps.record).toHaveBeenCalledWith('t1', 'lead-1', dto, 'a1');
    });
    it('converts a lead', () => {
      conversions.convert.mockReturnValue('conv');
      expect(c.convert(req, 'lead-1', dto)).toBe('conv');
      expect(conversions.convert).toHaveBeenCalledWith(
        't1',
        'lead-1',
        dto,
        'a1',
      );
    });
    it('refuses unauthenticated calls before touching a service', () => {
      expect(() => c.list(anon, dto)).toThrow();
      expect(() => c.recordFollowUp(anon, 'l', dto)).toThrow();
      expect(() => c.convert(anon, 'l', dto)).toThrow();
      expect(inbox.list).not.toHaveBeenCalled();
      expect(followUps.record).not.toHaveBeenCalled();
      expect(conversions.convert).not.toHaveBeenCalled();
    });
  });

  it('AdmissionsLeadHistoryController reads follow-up history for the tenant and actor', () => {
    const queries = { leadFollowUps: jest.fn().mockReturnValue('history') };
    const c = new AdmissionsLeadHistoryController(queries as never);
    expect(c.history(req, 'lead-1', dto)).toBe('history');
    expect(queries.leadFollowUps).toHaveBeenCalledWith(
      't1',
      'a1',
      'lead-1',
      dto,
    );
    expect(() => c.history(anon, 'lead-1', dto)).toThrow();
  });

  it('AdmissionsWithdrawalController withdraws as the actor', () => {
    const withdrawals = { withdraw: jest.fn().mockReturnValue('withdrawn') };
    const c = new AdmissionsWithdrawalController(withdrawals as never);
    expect(c.withdraw(req, 'app-1', dto)).toBe('withdrawn');
    expect(withdrawals.withdraw).toHaveBeenCalledWith('t1', 'app-1', dto, 'a1');
    expect(() => c.withdraw(anon, 'app-1', dto)).toThrow();
  });

  it('AdmissionsOfferResponseController responds as the actor', () => {
    const responses = { respond: jest.fn().mockReturnValue('responded') };
    const c = new AdmissionsOfferResponseController(responses as never);
    expect(c.respond(req, 'offer-1', dto)).toBe('responded');
    expect(responses.respond).toHaveBeenCalledWith('t1', 'offer-1', dto, 'a1');
    expect(() => c.respond(anon, 'offer-1', dto)).toThrow();
  });
});
