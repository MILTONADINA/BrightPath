import type { RoleScopedRequest } from '../auth/roles.guard';
import type {
  AlumniJobsCreatePostingDto,
  AlumniJobsHandoffDto,
  AlumniJobsListQueryDto,
  AlumniJobsModerationDto,
  AlumniJobsReportDto,
} from './dto/alumni-jobs-community.dto';
import {
  alumniJcActorFrom,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';
import {
  createJobPosting,
  moderateJobPosting,
} from './alumni-job-postings.helper';
import { listVisibleJobs } from './alumni-job-visibility.helper';
import {
  issueHandoff,
  readHandoffNotice,
  reportJobPosting,
} from './alumni-job-handoff.helper';

/** Bodies of the AlumniJobsCommunityController routes, kept out of the capped controller. */

export function createPostingRoute(
  deps: AlumniJcDeps,
  body: AlumniJobsCreatePostingDto,
  req: RoleScopedRequest,
) {
  return createJobPosting(deps, alumniJcActorFrom(req), body, new Date());
}

export function moderatePostingRoute(
  deps: AlumniJcDeps,
  id: string,
  body: AlumniJobsModerationDto,
  req: RoleScopedRequest,
) {
  return moderateJobPosting(deps, alumniJcActorFrom(req), id, body, new Date());
}

export function listJobsRoute(
  deps: AlumniJcDeps,
  query: AlumniJobsListQueryDto,
  req: RoleScopedRequest,
) {
  return listVisibleJobs(deps, alumniJcActorFrom(req), query, new Date());
}

export function readNoticeRoute(
  deps: AlumniJcDeps,
  id: string,
  req: RoleScopedRequest,
) {
  return readHandoffNotice(deps, alumniJcActorFrom(req), id, new Date());
}

export function issueHandoffRoute(
  deps: AlumniJcDeps,
  id: string,
  body: AlumniJobsHandoffDto,
  req: RoleScopedRequest,
) {
  return issueHandoff(deps, alumniJcActorFrom(req), id, body, new Date());
}

export function reportPostingRoute(
  deps: AlumniJcDeps,
  id: string,
  body: AlumniJobsReportDto,
  req: RoleScopedRequest,
) {
  return reportJobPosting(deps, alumniJcActorFrom(req), id, body, new Date());
}
