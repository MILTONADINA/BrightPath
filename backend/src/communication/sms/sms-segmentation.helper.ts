/**
 * SMS encoding and segment measurement (features/feature-09 FR-017;
 * BP-COMMS-SMS-DISCLOSURE-001). Follows the 3GPP TS 23.038 rules:
 *
 * - GSM 7-bit: every character of the basic set costs one septet; the
 *   extension characters cost two septets (escape plus character). A single
 *   SMS carries 160 septets; a concatenated part carries 153.
 * - UCS-2: any character outside the GSM set switches the whole body to 16-bit
 *   units. Counting is by UTF-16 code unit, so a supplementary-plane character
 *   (a surrogate pair) costs two units. A single SMS carries 70 units; a
 *   concatenated part carries 67.
 *
 * The approved segment budget is not defined in the repository or spec. This
 * helper measures; it does not decide whether a body is within budget.
 */

// 3GPP TS 23.038 basic character set, in code order (not including ESC).
const GSM_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?' +
  '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';

// Extension table: each character costs two septets.
const GSM_EXTENDED = '\f^{}\\[~]|€';

const GSM_BASIC_SET = new Set([...GSM_BASIC]);
const GSM_EXTENDED_SET = new Set([...GSM_EXTENDED]);

export type SmsEncoding = 'GSM-7' | 'UCS-2';

export interface SmsSegmentation {
  encoding: SmsEncoding;
  /** Septets for GSM-7, UTF-16 code units for UCS-2. */
  units: number;
  /** Segments the body is sent as. 0 for an empty body. */
  segments: number;
  /** UTF-8 byte length of the body, for byte-budget reporting. */
  utf8_bytes: number;
}

/** Measures how a body would be encoded and split into SMS segments. */
export function measureSmsSegments(body: string): SmsSegmentation {
  const utf8_bytes = Buffer.byteLength(body, 'utf8');
  if (body.length === 0) {
    return { encoding: 'GSM-7', units: 0, segments: 0, utf8_bytes };
  }

  let gsm = true;
  let septets = 0;
  for (const ch of body) {
    if (GSM_BASIC_SET.has(ch)) {
      septets += 1;
    } else if (GSM_EXTENDED_SET.has(ch)) {
      septets += 2;
    } else {
      gsm = false;
      break;
    }
  }

  if (gsm) {
    return {
      encoding: 'GSM-7',
      units: septets,
      segments: septets <= 160 ? 1 : Math.ceil(septets / 153),
      utf8_bytes,
    };
  }

  const units = body.length; // UTF-16 code units; surrogate pairs count 2.
  return {
    encoding: 'UCS-2',
    units,
    segments: units <= 70 ? 1 : Math.ceil(units / 67),
    utf8_bytes,
  };
}
