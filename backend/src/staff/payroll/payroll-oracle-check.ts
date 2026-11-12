import { formatMinor, oracleRateLine, OracleRounding } from './payroll-oracle';

/**
 * Line verifier for the exact calculation (FR-011). It re-derives every gross,
 * rule amount and net from the oracle's BigInt arithmetic and reports the
 * lines that disagree. It is structural (no import of the calculator), so the
 * calculator cannot pass its own result off as an independent check. Reports
 * carry employee, kind and rule only, never amounts.
 */
export interface OracleCheckLine {
  employeeId: string;
  kind: string;
  amount: string;
  ruleId: string | null;
}

export interface OracleCheckRule {
  id: string;
  rate: string | null;
  flatAmount: string | null;
}

export interface OracleCheckInput {
  lines: readonly OracleCheckLine[];
  rules: readonly OracleCheckRule[];
  minorUnits: number;
  mode: OracleRounding;
}

export interface OracleMismatch {
  employeeId: string;
  kind: string;
  ruleId: string | null;
}

/** Decimal text at `minor` places to a BigInt count of minor units. */
function toMinor(text: string, minor: number): bigint {
  const negative = text.startsWith('-');
  const unsigned = negative ? text.slice(1) : text;
  const [whole, fraction = ''] = unsigned.split('.');
  const value = BigInt(`${whole}${fraction.padEnd(minor, '0')}`);
  return negative ? -value : value;
}

export function verifyLinesWithOracle(
  input: OracleCheckInput,
): OracleMismatch[] {
  const { minorUnits: minor, mode } = input;
  const byEmployee = new Map<string, OracleCheckLine[]>();
  for (const line of input.lines) {
    const group = byEmployee.get(line.employeeId) ?? [];
    group.push(line);
    byEmployee.set(line.employeeId, group);
  }

  const mismatches: OracleMismatch[] = [];
  for (const [employeeId, lines] of byEmployee) {
    const gross = lines
      .filter((l) => l.kind === 'EARNING')
      .reduce((sum, l) => sum + toMinor(l.amount, minor), 0n);
    const grossText = formatMinor(gross, minor);
    let deductions = 0n;

    for (const line of lines) {
      if (line.kind === 'EARNING' || line.kind === 'NET') continue;
      const rule = input.rules.find((r) => r.id === line.ruleId);
      if (!rule) {
        mismatches.push({ employeeId, kind: line.kind, ruleId: line.ruleId });
        continue;
      }
      const expected =
        rule.rate !== null
          ? oracleRateLine(grossText, rule.rate, minor, mode)
          : oracleRateLine(rule.flatAmount ?? '0', '1', minor, mode);
      if (expected !== line.amount) {
        mismatches.push({ employeeId, kind: line.kind, ruleId: rule.id });
      }
      if (line.kind === 'DEDUCTION' || line.kind === 'TAX') {
        deductions += toMinor(line.amount, minor);
      }
    }

    const net = lines.find((l) => l.kind === 'NET');
    const expectedNet = formatMinor(gross - deductions, minor);
    if (!net || net.amount !== expectedNet) {
      mismatches.push({ employeeId, kind: 'NET', ruleId: null });
    }
  }
  return mismatches;
}
