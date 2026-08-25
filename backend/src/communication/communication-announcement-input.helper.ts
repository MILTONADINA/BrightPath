import { Prisma } from '@prisma/client';

export interface AnnouncementCreateInput {
  tenant_id: string;
  created_by: string;
  title: string;
  content: string;
  target_audience?: string;
  class_id?: string;
  priority?: string;
  expires_at?: string;
}

export function announcementCreateData(
  input: AnnouncementCreateInput,
): Prisma.announcementsUncheckedCreateInput {
  return {
    title: input.title,
    content: input.content,
    target_audience: input.target_audience || 'all',
    priority: input.priority || 'normal',
    publish_at: new Date(),
    is_published: true,
    ...(input.class_id ? { target_class_id: input.class_id } : {}),
    ...(input.expires_at ? { expires_at: new Date(input.expires_at) } : {}),
  } as Prisma.announcementsUncheckedCreateInput;
}
