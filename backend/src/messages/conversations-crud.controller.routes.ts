import { requireTenantId } from '../common/require-tenant-id';
import { ConversationsCrudService } from './conversations-crud.service';
import { MessageResponseDto } from './dto/message-response.dto';

export interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

/** Handler bodies of ConversationsCrudController, moved unchanged apart from the receiver. */
export function listMessages(
  crud: ConversationsCrudService,
  id: string,
  limit: string | undefined,
  before: string | undefined,
  req: AuthenticatedRequest,
): Promise<MessageResponseDto[]> {
  const parsed = limit ? parseInt(limit, 10) : 50;
  return crud.listMessages(
    id,
    req.user.sub,
    requireTenantId(req.user.tenant_id),
    Number.isFinite(parsed) && parsed > 0 ? parsed : 50,
    before,
  );
}
