import { SetMetadata } from '@nestjs/common';
import type { CredentialChannel } from '../surface-credential-paths.helper';

export const CREDENTIAL_CHANNELS_KEY = 'credentialChannels';

/**
 * Feature 35 FR-010 / US-35.3: the operation-catalogue projection of the
 * credential channels an operation admits (ADR-005 item 6; ADR-007-A7).
 *
 * `@CredentialChannels('BFF_SESSION')` marks a portal-only operation; a Bearer
 * request to it is refused by CredentialChannelGuard before the handler runs.
 * `@CredentialChannels('BFF_SESSION', 'BEARER')` admits both channels.
 *
 * OPEN (ADR-007 is still Proposed): the per-operation catalogue does not exist
 * yet, so only routes that ADR-005 already fixes as BFF-only carry this
 * metadata. An operation without it keeps today's behaviour; no entry is
 * inferred from a route path, role or controller name.
 */
export const CredentialChannels = (
  ...channels: [CredentialChannel, ...CredentialChannel[]]
) => SetMetadata(CREDENTIAL_CHANNELS_KEY, Object.freeze([...channels]));
