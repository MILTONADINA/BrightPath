import type { ContactChannel } from './identity-contact-change-crypto.helper';

/**
 * US-21.4 / FR-027 provider boundary. Codes, notices, the provider-side
 * contact update and the provider-side session revocation happen ONLY through
 * this port. No live provider or key is wired in this build:
 * - UNCONFIGURED_CONTACT_CHANGE_PORTS (the module binding) answers the
 *   refusing value everywhere, so even an admitted change cannot start
 *   (delivery fails and the open row is cancelled);
 * - createSandboxContactChangePorts() is an in-memory adapter for tests and
 *   local development that records what would have been sent.
 *
 * The old-channel notice takes no contact argument at all, so the notice can
 * never carry the new value (FR-027 d). The old contact is resolved by the
 * adapter from the principal id; it never passes through BrightPath.
 */
export type ContactDelivery = 'sent' | 'unreachable' | 'failed';
export type ContactApply = 'applied' | 'conflict' | 'failed';

export interface ContactChangePorts {
  /** Single-use code to the principal's CURRENT contact on this channel. */
  sendOldChannelCode(args: {
    tenantId: string;
    principalId: string;
    channel: ContactChannel;
    changeId: string;
    code: string;
  }): Promise<ContactDelivery>;
  /** Single-use code to the proposed new contact. */
  sendNewChannelCode(args: {
    tenantId: string;
    channel: ContactChannel;
    changeId: string;
    contact: string;
    code: string;
  }): Promise<ContactDelivery>;
  /** Completion notice to the old contact; carries no new value by type. */
  sendOldChannelNotice(args: {
    tenantId: string;
    principalId: string;
    channel: ContactChannel;
    changeId: string;
  }): Promise<ContactDelivery>;
  /**
   * Replace the principal's contact at the provider; idempotent by changeId.
   * `conflict` = the provider refuses the value (for example a login contact
   * held by another subject); BrightPath never merges or rebinds on it.
   */
  applyContact(args: {
    tenantId: string;
    principalId: string;
    channel: ContactChannel;
    changeId: string;
    contact: string;
  }): Promise<ContactApply>;
  /** Revoke every provider/web session of the principal except keepSessionId. */
  revokeOtherSessions(args: {
    tenantId: string;
    principalId: string;
    keepSessionId: string | null;
  }): Promise<'revoked' | 'failed'>;
  /** True when another administrator than the operator can confirm (LB-06-F08). */
  secondAdministratorAvailable(args: {
    tenantId: string;
    principalId: string;
    operatorId: string;
  }): Promise<boolean>;
}

export const UNCONFIGURED_CONTACT_CHANGE_PORTS: ContactChangePorts = {
  sendOldChannelCode: () => Promise.resolve('failed'),
  sendNewChannelCode: () => Promise.resolve('failed'),
  sendOldChannelNotice: () => Promise.resolve('failed'),
  applyContact: () => Promise.resolve('failed'),
  revokeOtherSessions: () => Promise.resolve('failed'),
  // Fail toward the stricter path: a second confirmation is required.
  secondAdministratorAvailable: () => Promise.resolve(true),
};

export const CONTACT_CHANGE_PORTS = Symbol('CONTACT_CHANGE_PORTS');

export interface SandboxContactMessage {
  kind: 'old_code' | 'new_code' | 'old_notice';
  changeId: string;
  channel: ContactChannel;
  /** Present only for the new-code leg; never for a notice. */
  to?: string;
  body: string;
}

export interface SandboxContactChangePorts extends ContactChangePorts {
  readonly outbox: SandboxContactMessage[];
  readonly applied: Array<{ principalId: string; changeId: string }>;
  readonly revocations: Array<{ principalId: string; keep: string | null }>;
}

/** In-memory adapter: no network, no key; behaviour is configurable for tests. */
export function createSandboxContactChangePorts(
  options: {
    oldChannel?: ContactDelivery;
    newChannel?: ContactDelivery;
    apply?: ContactApply;
    secondAdministrator?: boolean;
  } = {},
): SandboxContactChangePorts {
  const outbox: SandboxContactMessage[] = [];
  const applied: Array<{ principalId: string; changeId: string }> = [];
  const revocations: Array<{ principalId: string; keep: string | null }> = [];
  return {
    outbox,
    applied,
    revocations,
    sendOldChannelCode(a) {
      const result = options.oldChannel ?? 'sent';
      if (result === 'sent') {
        outbox.push({
          kind: 'old_code',
          changeId: a.changeId,
          channel: a.channel,
          body: `Your BrightPath confirmation code is ${a.code}.`,
        });
      }
      return Promise.resolve(result);
    },
    sendNewChannelCode(a) {
      const result = options.newChannel ?? 'sent';
      if (result === 'sent') {
        outbox.push({
          kind: 'new_code',
          changeId: a.changeId,
          channel: a.channel,
          to: a.contact,
          body: `Your BrightPath confirmation code is ${a.code}.`,
        });
      }
      return Promise.resolve(result);
    },
    sendOldChannelNotice(a) {
      outbox.push({
        kind: 'old_notice',
        changeId: a.changeId,
        channel: a.channel,
        body:
          'Your BrightPath sign-in or notice contact was changed. If this ' +
          'was not you, contact your school administrator.',
      });
      return Promise.resolve(
        options.oldChannel === 'unreachable' ? 'unreachable' : 'sent',
      );
    },
    applyContact(a) {
      const result = options.apply ?? 'applied';
      if (
        result === 'applied' &&
        !applied.some((x) => x.changeId === a.changeId)
      ) {
        applied.push({ principalId: a.principalId, changeId: a.changeId });
      }
      return Promise.resolve(result);
    },
    revokeOtherSessions(a) {
      revocations.push({ principalId: a.principalId, keep: a.keepSessionId });
      return Promise.resolve('revoked');
    },
    secondAdministratorAvailable() {
      return Promise.resolve(options.secondAdministrator ?? true);
    },
  };
}
