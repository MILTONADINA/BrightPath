/** GR-02: the platform operator check every platform item service starts with. */
import { refusal } from './governed.errors';
import type { GovernedStep, PlatformOperatorAuthority } from './governed.ports';

export async function requireOperator(
  operators: PlatformOperatorAuthority,
  personId: string,
  family: string,
  step: GovernedStep,
): Promise<void> {
  if (!(await operators.isNamedOperator(personId, family, step)))
    throw refusal('GOVERNED_OPERATOR_NOT_NAMED');
}
