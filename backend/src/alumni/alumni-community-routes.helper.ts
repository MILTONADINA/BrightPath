import type { RoleScopedRequest } from '../auth/roles.guard';
import type { CommunitySpace } from '../common/graph-alumni-jobs-community-policy-helper';
import type {
  AlumniCommunityLinkPublishDto,
  AlumniCommunityLinkReportDto,
  AlumniCommunityLinkWithdrawDto,
  AlumniJobsListQueryDto,
} from './dto/alumni-jobs-community.dto';
import {
  alumniJcActorFrom,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';
import {
  listCommunityLinks,
  publishCommunityLink,
  readCommunitySpace,
  reportCommunityLink,
  withdrawCommunityLink,
} from './alumni-community-link.helper';

/** Bodies of the AlumniCommunityController routes, kept out of the capped controller. */

export function publishLinkRoute(
  deps: AlumniJcDeps,
  body: AlumniCommunityLinkPublishDto,
  req: RoleScopedRequest,
) {
  return publishCommunityLink(deps, alumniJcActorFrom(req), body);
}

export function listLinksRoute(
  deps: AlumniJcDeps,
  query: AlumniJobsListQueryDto,
  req: RoleScopedRequest,
) {
  return listCommunityLinks(
    deps,
    alumniJcActorFrom(req),
    query.cursor,
    query.limit ?? 25,
  );
}

export function reportLinkRoute(
  deps: AlumniJcDeps,
  id: string,
  body: AlumniCommunityLinkReportDto,
  req: RoleScopedRequest,
) {
  return reportCommunityLink(
    deps,
    alumniJcActorFrom(req),
    id,
    body,
    new Date(),
  );
}

export function withdrawLinkRoute(
  deps: AlumniJcDeps,
  id: string,
  body: AlumniCommunityLinkWithdrawDto,
  req: RoleScopedRequest,
) {
  return withdrawCommunityLink(
    deps,
    alumniJcActorFrom(req),
    id,
    body,
    new Date(),
  );
}

export function readSpaceRoute(
  deps: AlumniJcDeps,
  space: CommunitySpace,
  req: RoleScopedRequest,
) {
  return readCommunitySpace(deps, alumniJcActorFrom(req), space);
}
