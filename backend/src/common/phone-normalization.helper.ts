/** ISO-3166 alpha-2 to E.164 calling code for all 54 African states. */
const AFRICAN_CALLING_CODES: Record<string, string> = {
  DZ: '213',
  AO: '244',
  BJ: '229',
  BW: '267',
  BF: '226',
  BI: '257',
  CV: '238',
  CM: '237',
  CF: '236',
  TD: '235',
  KM: '269',
  CG: '242',
  CD: '243',
  CI: '225',
  DJ: '253',
  EG: '20',
  GQ: '240',
  ER: '291',
  SZ: '268',
  ET: '251',
  GA: '241',
  GM: '220',
  GH: '233',
  GN: '224',
  GW: '245',
  KE: '254',
  LS: '266',
  LR: '231',
  LY: '218',
  MG: '261',
  MW: '265',
  ML: '223',
  MR: '222',
  MU: '230',
  MA: '212',
  MZ: '258',
  NA: '264',
  NE: '227',
  NG: '234',
  RW: '250',
  ST: '239',
  SN: '221',
  SC: '248',
  SL: '232',
  SO: '252',
  ZA: '27',
  SS: '211',
  SD: '249',
  TZ: '255',
  TG: '228',
  TN: '216',
  UG: '256',
  ZM: '260',
  ZW: '263',
};

/** Canonical `+`-prefixed E.164, or null when national context is unavailable. */
export function canonicalizePhone(
  phone: string | null | undefined,
  countryCode: string | null | undefined,
): string | null {
  const raw = phone?.trim() ?? '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (!raw.startsWith('+') && !raw.replace(/\D/g, '').startsWith('00')) {
    const callingCode = countryCode
      ? AFRICAN_CALLING_CODES[countryCode.trim().toUpperCase()]
      : undefined;
    if (!callingCode) return null;
    if (digits.startsWith('0')) {
      digits = callingCode + digits.slice(1);
    } else if (
      !digits.startsWith(callingCode) ||
      digits.length < callingCode.length + 7
    ) {
      digits = callingCode + digits;
    }
  }
  return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
}
