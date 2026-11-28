import type { ScreeningProtocolOption } from '@/hooks/clinical/useClinicalScreening';
import type { MeasurementDraft } from './ScreeningMeasurementFields';

export const EMPTY_MEASUREMENT: MeasurementDraft = { protocolKey: '', unit: '', value: '' };

const VALUE_PATTERN = /^-?\d{1,9}(\.\d{1,4})?$/;

export const protocolKeyOf = (p: { protocol_id: string; protocol_version: number }) =>
  `${p.protocol_id}@${p.protocol_version}`;

export function findProtocol(
  options: readonly ScreeningProtocolOption[],
  key: string,
): ScreeningProtocolOption | undefined {
  return options.find((p) => protocolKeyOf(p) === key);
}

export function isValueValid(value: string): boolean {
  return VALUE_PATTERN.test(value.trim());
}

/** True when the draft names an approved protocol, one of its units and a valid value. */
export function isMeasurementComplete(
  options: readonly ScreeningProtocolOption[],
  draft: MeasurementDraft,
): boolean {
  const protocol = findProtocol(options, draft.protocolKey);
  return Boolean(protocol && protocol.units.includes(draft.unit) && isValueValid(draft.value));
}
