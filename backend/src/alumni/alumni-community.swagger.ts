import type { ApiOperationOptions, ApiParamOptions } from '@nestjs/swagger';

export const SPACES = {
  news: 'news',
  forum: 'forum',
  gallery: 'gallery',
} as const;

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const PUBLISH_OPERATION: ApiOperationOptions = {
  summary:
    'Publish an external community link with owner, notices and exit (alumni.community.link)',
};

export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'Keyset-paged published community links for the viewer school',
};

export const REPORT_OPERATION: ApiOperationOptions = {
  summary: 'Report an unsafe community link (hides it pending review)',
};

export const WITHDRAW_OPERATION: ApiOperationOptions = {
  summary:
    'Withdraw a community link and publish its exit path (alumni.community.link)',
};

export const SPACE_PARAM: ApiParamOptions = {
  name: 'space',
  enum: Object.values(SPACES),
};

export const SPACE_OPERATION: ApiOperationOptions = {
  summary: 'News, forum or gallery binding; unavailable unless moderated',
};
