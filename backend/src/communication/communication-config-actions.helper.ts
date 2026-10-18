import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { CommunicationDeliveryService } from './communication-delivery.service';
import { CommunicationTemplatesService } from './communication-templates.service';
import {
  communicationActorFromRequest,
  communicationCreateOrganization,
  communicationUserIdFromRequest,
  type CommunicationScopedRequest,
} from './communication-actor-scope.helper';
import type {
  CreateCommunicationTemplateDto,
  SetupDefaultTemplatesDto,
} from './dto/comm-templates.dto';
import { commTenantOrThrow } from './comm-admin.access';

const templateOrganization = (scope: ActorOrganizationScope | undefined) =>
  communicationCreateOrganization(scope);

export function setupTemplates(
  service: CommunicationTemplatesService,
  req: CommunicationScopedRequest,
  dto: SetupDefaultTemplatesDto,
) {
  return service.setupDefaults(
    commTenantOrThrow(req),
    communicationUserIdFromRequest(req),
    templateOrganization(req.organizationScope),
    dto,
  );
}

export function createTemplate(
  service: CommunicationTemplatesService,
  req: CommunicationScopedRequest,
  dto: CreateCommunicationTemplateDto,
) {
  return service.create(
    commTenantOrThrow(req),
    communicationUserIdFromRequest(req),
    templateOrganization(req.organizationScope),
    dto,
  );
}

export function deliveryStatus(
  service: CommunicationDeliveryService,
  req: CommunicationScopedRequest,
  messageId: string,
) {
  return service.getDeliveryStatus(
    commTenantOrThrow(req),
    messageId,
    communicationActorFromRequest(req),
  );
}
