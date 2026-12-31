/**
 * features/feature-09 FR-024: the capability route guard as a test module wires
 * it, with a grant source that holds only what the test seeds for one actor.
 */
import type { Provider } from '@nestjs/common';
import type { CommunicationCapability } from '../common/capabilities/communication.capabilities';
import { CommCapabilityRouteGuard } from './comm-send-permission.guard';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from './outbox/comm-capability-grants';

export function seededCommCapabilityProviders(
  tenantId: string,
  actorId: string,
  capabilities: readonly CommunicationCapability[],
): Provider[] {
  const source: CommCapabilityGrantSource = {
    isGranted: (request: CommCapabilityRequest) =>
      Promise.resolve(
        request.tenantId === tenantId &&
          request.actorId === actorId &&
          capabilities.includes(request.capability),
      ),
  };
  return [
    CommCapabilityRouteGuard,
    { provide: COMM_CAPABILITY_GRANTS, useValue: source },
  ];
}
