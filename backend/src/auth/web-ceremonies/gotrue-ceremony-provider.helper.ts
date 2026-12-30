/**
 * Feature 42 FR-001 / US-05.3 (OWNER-IDENTITY-001 Option A): the production
 * provider path for the emailed link ceremonies.
 *
 * `GoTrueMfaProvider` binds the session-bound TOTP ceremonies and inherits the
 * disabled adapter for everything else, so recovery and initial password have
 * no real implementation. This subclass keeps the MFA behaviour unchanged and
 * adds only the two operations a link ceremony needs:
 *
 *  - setPassword: the GoTrue admin API with the service-role key, which is the
 *    only credential allowed to change another identity's password. The key is
 *    read from the setting the backend already uses (SUPABASE_SERVICE_ROLE_KEY).
 *  - deliverLink: the backend's single transactional-email operation (LB-17) —
 *    never Supabase's hosted mailer. The identity's own provider address is
 *    read from GoTrue, never from caller input, so a link cannot be sent to a
 *    substituted contact.
 *
 * Every failure answers the one generic ceremony-unavailable error: no
 * provider error text, token, password or address crosses this boundary and
 * nothing here logs. Same transport rules as the parent: redirect 'error',
 * no-store, omitted credentials and a bounded JSON reply.
 */
import { boundedJson } from '../bff-provider-exchange.helper';
import {
  providerPrincipalRequest,
  type ProviderLimiterPrincipal,
} from '../provider-principal-request.helper';
import type { CeremonyLinkMailPort } from './ceremony-link-mailer.helper';
import type { BffMfaCustody } from './bff-mfa-custody.helper';
import { ceremonyUnavailable } from './ceremony-errors.helper';
import {
  GoTrueMfaProvider,
  type MfaTokenValidator,
} from './gotrue-mfa-provider.helper';

export interface CeremonyProviderConfig {
  /** GoTrue service-role key (SUPABASE_SERVICE_ROLE_KEY): admin API only. */
  readonly serviceRoleKey: string;
  readonly mail?: CeremonyLinkMailPort;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PASSWORD = 1024;
const MAX_URL = 2048;

const bounded = (value: unknown, max: number): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  Buffer.byteLength(value, 'utf8') <= max;

export class GoTrueCeremonyProvider extends GoTrueMfaProvider {
  readonly #origin: string;
  readonly #transport: typeof fetch;
  readonly #serviceRoleKey: string;
  readonly #mail?: CeremonyLinkMailPort;

  constructor(
    origin: string,
    apiKey: string,
    custody: BffMfaCustody,
    validator: MfaTokenValidator,
    config: CeremonyProviderConfig,
    transport: typeof fetch = fetch,
  ) {
    // The parent validates the strict HTTPS origin and the anon key.
    super(origin, apiKey, custody, validator, transport);
    this.#origin = origin;
    this.#transport = transport;
    this.#serviceRoleKey = config.serviceRoleKey;
    this.#mail = config.mail;
  }

  /** Service-role admin call. Any answer that is not a bounded 2xx is generic. */
  private async admin(
    principal: ProviderLimiterPrincipal,
    path: string,
    method: 'GET' | 'PUT' | 'POST',
    body?: Record<string, string | boolean>,
  ): Promise<Record<string, unknown>> {
    if (!bounded(this.#serviceRoleKey, 16384)) throw ceremonyUnavailable();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await this.#transport(
        `${this.#origin}/auth/v1${path}`,
        providerPrincipalRequest(principal, {
          method,
          redirect: 'error',
          credentials: 'omit',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            apikey: this.#serviceRoleKey,
            Authorization: `Bearer ${this.#serviceRoleKey}`,
            Accept: 'application/json',
            ...(body ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
      );
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        throw ceremonyUnavailable();
      }
      if (response.status === 204) return {};
      const data = await boundedJson(response);
      if (controller.signal.aborted) throw ceremonyUnavailable();
      return data;
    } catch {
      // Provider text, a rejected key and a transport fault all look the same.
      throw ceremonyUnavailable();
    } finally {
      controller.abort();
      clearTimeout(timer);
    }
  }

  /**
   * Set the account's password. The caller has already claimed a single-use
   * link for exactly this user id and enforced the platform password policy.
   */
  override async setPassword(
    userId: string,
    newPassword: string,
  ): Promise<void> {
    if (!UUID.test(userId) || !bounded(newPassword, MAX_PASSWORD))
      throw ceremonyUnavailable();
    await this.admin({ userId }, `/admin/users/${userId}`, 'PUT', {
      password: newPassword,
    });
  }

  /**
   * Email the single-use link to the identity's own address. The purpose is
   * carried in the message, never in the URL: the link itself is one token.
   * The durable issuance id is required — without it the link would have no
   * server-owned source to resolve, so nothing is sent.
   */
  override async deliverLink(
    userId: string,
    purpose: 'RECOVERY' | 'SETUP',
    url: string,
    issuanceId: string,
  ): Promise<void> {
    if (
      !UUID.test(userId) ||
      !UUID.test(issuanceId) ||
      !bounded(url, MAX_URL) ||
      !url.startsWith('https://')
    )
      throw ceremonyUnavailable();
    if (purpose !== 'RECOVERY' && purpose !== 'SETUP')
      throw ceremonyUnavailable();
    const user = await this.admin({ userId }, `/admin/users/${userId}`, 'GET');
    const email = user.email;
    if (!bounded(email, 320) || !EMAIL_SHAPE.test(email))
      throw ceremonyUnavailable();
    if (!this.#mail) throw ceremonyUnavailable();
    await this.#mail.sendLink({ to: email, purpose, url, issuanceId });
  }

  /**
   * OWNER-INVITE-001 Option A: create the invited address's subject with its
   * first password in one admin call. email_confirm is true because possession
   * of the emailed single-use setup link is the proof of the address; the
   * caller has already verified the invitation's contact digest and has found
   * no existing subject for it. A create that the provider rejects is generic.
   */
  override async createEmailPasswordSubject(input: {
    email: string;
    password: string;
    subjectId?: string;
  }): Promise<{ subjectId: string }> {
    const email = input.email;
    if (!bounded(email, 320) || !EMAIL_SHAPE.test(email))
      throw ceremonyUnavailable();
    if (!bounded(input.password, MAX_PASSWORD)) throw ceremonyUnavailable();
    if (input.subjectId !== undefined && !UUID.test(input.subjectId))
      throw ceremonyUnavailable();
    const created = await this.admin(
      { identifier: email },
      '/admin/users',
      'POST',
      {
        email,
        password: input.password,
        email_confirm: true,
        ...(input.subjectId ? { id: input.subjectId } : {}),
      },
    );
    const subjectId = created.id;
    if (!bounded(subjectId, 64) || !UUID.test(subjectId))
      throw ceremonyUnavailable();
    if (input.subjectId !== undefined && input.subjectId !== subjectId)
      throw ceremonyUnavailable();
    return { subjectId };
  }
}
