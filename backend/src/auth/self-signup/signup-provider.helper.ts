import { isEmail, isUUID } from 'class-validator';
import { boundedJson } from '../bff-provider-exchange.helper';
import { providerPrincipalRequest } from '../provider-principal-request.helper';
import type { SignupProvider, SignupSubject } from './signup.contract';

/** Backend admin API only. Never calls public signup or provider mail. */
export class SignupAdminProvider implements SignupProvider {
  constructor(
    private readonly origin: string,
    private readonly adminKey: string,
    private readonly transport: typeof fetch,
  ) {
    const url = new URL(origin);
    if (
      url.protocol !== 'https:' ||
      url.origin !== origin ||
      url.username ||
      url.password ||
      !adminKey
    )
      throw new Error('SELF_SIGNUP_PROVIDER_UNAVAILABLE');
  }

  async create(input: {
    id: string;
    email: string;
    password: string;
  }): Promise<void> {
    if (!isUUID(input.id) || !isEmail(input.email)) throw this.unavailable();
    const result = await this.request(input.id, '/admin/users', 'POST', {
      id: input.id,
      email: input.email,
      password: input.password,
      email_confirm: false,
    });
    if (
      result?.id !== input.id ||
      result.email !== input.email ||
      result.email_confirmed_at
    )
      throw this.unavailable();
  }

  async read(id: string): Promise<SignupSubject | null> {
    const result = await this.request(id, `/admin/users/${id}`, 'GET');
    if (!result) return null;
    if (
      result.id !== id ||
      typeof result.email !== 'string' ||
      !isEmail(result.email)
    )
      throw this.unavailable();
    return {
      id,
      email: result.email,
      confirmed:
        typeof result.email_confirmed_at === 'string' &&
        Number.isFinite(Date.parse(result.email_confirmed_at)),
    };
  }

  async confirm(id: string): Promise<void> {
    await this.request(id, `/admin/users/${id}`, 'PUT', {
      email_confirm: true,
    });
  }

  private async request(
    id: string,
    path: string,
    method: string,
    body?: Record<string, string | boolean>,
  ): Promise<Record<string, unknown> | null> {
    if (!isUUID(id)) throw this.unavailable();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await this.transport(
        `${this.origin}/auth/v1${path}`,
        providerPrincipalRequest(
          { userId: id },
          {
            method,
            redirect: 'error',
            credentials: 'omit',
            cache: 'no-store',
            signal: controller.signal,
            headers: {
              apikey: this.adminKey,
              Authorization: `Bearer ${this.adminKey}`,
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
          },
        ),
      );
      if (method === 'GET' && response.status === 404) {
        await response.body?.cancel();
        return null;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw this.unavailable();
      }
      const data = await boundedJson(response);
      if (controller.signal.aborted) throw this.unavailable();
      return data;
    } catch {
      throw this.unavailable();
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }

  private unavailable(): Error {
    return new Error('SELF_SIGNUP_PROVIDER_UNAVAILABLE');
  }
}
