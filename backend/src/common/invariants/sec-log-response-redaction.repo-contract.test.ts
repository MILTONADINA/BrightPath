import {
  finding,
  lineAt,
  readScanned,
  scannableText,
  walkSourceFiles,
} from './invariant-source-scan.spec-helper';

/**
 * INV-SEC-005 — logs and responses MUST NOT carry secrets or PII.
 *
 * A provider callback body, a phone number, an OTP or a message body copied
 * into a log escapes the access controls and deletion lifecycle of its
 * authoritative store: logs are shipped to consoles, vendors and support
 * systems and retained far longer than the row. Internal error text echoed in a
 * response is the same leak from the other end.
 *
 * Closed rule set, each proven against a violating fixture first:
 *  1. no log statement may receive a request/webhook body;
 *  2. no log statement may carry a phone number, OTP or message content;
 *  3. an HTTP response/exception may echo an error message only when the error
 *     is narrowed by `instanceof` or typed as a declared domain-error class —
 *     an unknown error's text never reaches a caller.
 *
 * The response-token half of the clause (a create-invitation response never
 * carries the raw single-use acceptance token) is gated separately by
 * backend/src/onboarding/onboarding-create-invitation-token.spec.ts.
 */

const LOG_CALL =
  /(?:this\.)?(?:logger|console)\.\w+\s*\(([\s\S]{0,400}?)\)\s*;/g;
const REQUEST_BODY = /\brawBody\b|\b(?:req|request|event|ctx\.request)\.body\b/;
const PII_IDENTIFIER =
  /\b(?:phone|phoneNumber|msisdn|otp|otpCode|messageBody|messageContent|content)\b/;

function logCallFindings(text: string, path: string): string[] {
  const scannable = scannableText(text);
  const violations: string[] = [];
  for (const match of scannable.matchAll(LOG_CALL)) {
    const argument = match[1];
    if (REQUEST_BODY.test(argument)) {
      violations.push(
        finding(
          path,
          lineAt(text, match.index ?? 0),
          `request body logged: ${compact(argument)}`,
        ),
      );
      continue;
    }
    if (PII_IDENTIFIER.test(argument)) {
      violations.push(
        finding(
          path,
          lineAt(text, match.index ?? 0),
          `PII logged: ${compact(argument)}`,
        ),
      );
    }
  }
  return violations;
}

const ECHO_SITES = [
  /throw new \w*Exception\s*\(([\s\S]{0,300}?)\)\s*;/g,
  /(?:res|response|reply)\.(?:status\([^)]*\)\s*\.\s*)?(?:json|send)\s*\(\s*([\s\S]{0,300}?)\)\s*;/g,
  /new Response\s*\(\s*([\s\S]{0,600}?)\)\s*;/g,
];
const UNTYPED_MESSAGE = /\b(?:error|err|exception|cause)\.message\b/;

/** A domain-error class declared in the same module is a typed, safe message. */
function declaresDomainError(text: string, typeName: string): boolean {
  return new RegExp(`class\\s+${typeName}\\s+extends\\s+\\w*Error\\b`).test(
    text,
  );
}

function enclosingParameterType(text: string, index: number): string | null {
  const window = text.slice(Math.max(0, index - 1500), index);
  const declaration = /(?:\bfunction\s+\w+|=>|\w+\s*\()[\s\S]{0,300}$/.exec(
    window,
  );
  const scope = declaration ? declaration[0] : window;
  const typed = /\b(?:error|err|exception|cause)\s*:\s*([A-Za-z_]\w*)/.exec(
    scope,
  );
  return typed ? typed[1] : null;
}

function responseEchoFindings(text: string, path: string): string[] {
  const scannable = scannableText(text);
  const violations: string[] = [];
  for (const site of ECHO_SITES) {
    for (const match of scannable.matchAll(site)) {
      const argument = match[1];
      if (!UNTYPED_MESSAGE.test(argument)) continue;
      if (/\binstanceof\b/.test(argument)) continue;
      const guard = scannable.slice(
        Math.max(0, (match.index ?? 0) - 260),
        match.index ?? 0,
      );
      // The `if (error instanceof DomainError)` narrows the SAME catch: the
      // message is then a declared policy sentence, not internal error text.
      if (/\b(?:error|err|exception|cause)\s+instanceof\s+\w+/.test(guard))
        continue;
      const parameterType = enclosingParameterType(scannable, match.index ?? 0);
      if (parameterType && declaresDomainError(text, parameterType)) continue;
      violations.push(
        finding(
          path,
          lineAt(text, match.index ?? 0),
          `error text echoed: ${compact(argument)}`,
        ),
      );
    }
  }
  return violations;
}

function compact(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 140);
}

/** Every INV-SEC-005 log/response leak in one module's source text. */
export function redactionFindings(text: string, path = '<fixture>'): string[] {
  return [...logCallFindings(text, path), ...responseEchoFindings(text, path)];
}

const ROOTS = ['backend/src', 'supabase/functions'];

describe('INV-SEC-005 logs and responses carry no secrets or PII', () => {
  it('INV-SEC-005: the scanner flags a logged request body and an untyped echoed message', () => {
    const leaking = [
      'this.logger.warn(JSON.stringify(req.body));',
      'console.log(`payload ${rawBody}`);',
      'this.logger.log(`otp ${otp} sent to ${phone}`);',
      'throw new BadRequestException(error.message);',
      'new Response(JSON.stringify({ error: error.message }));',
    ].join('\n');
    expect(redactionFindings(leaking)).toHaveLength(5);
  });

  it('INV-SEC-005: the scanner admits the closed, redacted forms', () => {
    const clean = [
      'this.logger.warn("provider callback rejected");',
      'this.logger.log(`sent ${count} messages`);',
      'throw new BadRequestException("Invalid date range");',
      'if (error instanceof DeliveryIdempotencyError) { throw new ConflictException(error.message); }',
      'new Response(JSON.stringify({ error: error instanceof DeliveryIdempotencyError ? error.message : "Failed" }));',
    ].join('\n');
    expect(redactionFindings(clean)).toEqual([]);
  });

  it('INV-SEC-005: a message from a locally declared domain-error type is admitted', () => {
    const typed = [
      'export class PricingConflict extends Error {}',
      'export function conflictResponse(error: PricingConflict): Response {',
      '  return new Response(JSON.stringify({ error: error.message }), { status: 409 });',
      '}',
    ].join('\n');
    expect(redactionFindings(typed)).toEqual([]);
  });

  it('INV-SEC-005: no backend or edge module logs a body or echoes an untyped error', () => {
    const violations: string[] = [];
    for (const root of ROOTS) {
      for (const path of walkSourceFiles(root)) {
        violations.push(...redactionFindings(readScanned(path), path));
      }
    }
    expect(violations).toEqual([]);
  });
});
