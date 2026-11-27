import { ErrorCode } from './errors/error-codes';
import {
  EXCHANGE_EVIDENCE_KEYS,
  ExchangeConnectionFact,
  admitExchangeConnection,
  classifyExchangeConnection,
} from './graph-provider-data-exchange-policy-helper';

const full = (): ExchangeConnectionFact => ({
  connection: 'knec-results',
  kind: 'government_exam',
  evidence: Object.fromEntries(
    EXCHANGE_EVIDENCE_KEYS.map((k) => [k, `ref-${k}`]),
  ),
});

describe('BP-BLUEPRINT-0457-001 FR-001 connections stay candidates until evidence exists', () => {
  it('has the ten evidence items named by the spec', () => {
    expect(EXCHANGE_EVIDENCE_KEYS).toHaveLength(10);
  });

  it('classifies a connection with no evidence as candidate', () => {
    const state = classifyExchangeConnection({
      connection: 'x',
      kind: 'accounting_gl',
      evidence: {},
    });
    expect(state.status).toBe('candidate');
    expect(state.missingEvidence).toHaveLength(10);
  });

  it('refuses an exchange against a candidate and lists what is missing', () => {
    const fact = full();
    fact.evidence.sandbox_certification = '  ';
    const v = admitExchangeConnection(fact);
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
    });
    expect((v as { reason: string }).reason).toContain('sandbox_certification');
  });

  it('refuses an unknown connection', () => {
    expect(admitExchangeConnection(null)).toMatchObject({ allowed: false });
  });

  it('admits a connection only when every evidence item is present', () => {
    const v = admitExchangeConnection(full());
    expect(v).toMatchObject({ allowed: true, value: { status: 'supported' } });
  });
});
