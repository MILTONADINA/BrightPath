import type { RoleScopedRequest } from '../auth/roles.guard';
import { alumniEventContext, type AlumniEventDeps } from './alumni-event-model.helper';
import { rejectClientAudienceQuery } from './alumni-event-publication.helper';
import { publishAlumniEventVersion } from './alumni-event-version.helper';
import type { AlumniEventIntentDto } from './dto/alumni-event-model.dto';
import type { AlumniEventOpsNoQueryDto } from './dto/alumni-event-operations.dto';

/** Body of AlumniEventModelController.publish, kept out of the capped controller. */
export function publishVersionRoute(
  deps: AlumniEventDeps,
  req: RoleScopedRequest,
  id: string,
  version: number,
  body: AlumniEventIntentDto,
  query: AlumniEventOpsNoQueryDto,
) {
    rejectClientAudienceQuery(query);
    return publishAlumniEventVersion(
      deps,
      alumniEventContext(req),
      id,
      version,
      body.intent_id,
    );
}
