import { backendApi } from './backendApi';
import { unwrapPage, type PageMeta } from './pagination';
import {
  mapConversationResponse,
  mapMessageResponse,
  type BackendConversationResponse,
  type BackendMessageResponse,
} from './conversationMappers';
import type { ParentTeacherConversation, PTConversationMessage } from './conversationTypes';

export interface ConversationPage<T> {
  data: T[];
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>>;
}

export async function fetchBackendConversationPage(
  limit = 50,
  after?: string
): Promise<ConversationPage<BackendConversationResponse>> {
  const page = unwrapPage(
    await backendApi.get<BackendConversationResponse[]>('/messages/conversations', {
      params: { limit, ...(after ? { after } : {}) },
    })
  );
  if (
    typeof page.meta?.hasMore !== 'boolean' ||
    typeof page.meta.total !== 'number' ||
    typeof page.meta.limit !== 'number'
  ) {
    throw new Error('Conversation list omitted authoritative pagination metadata');
  }
  return {
    data: page.data,
    meta: {
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor ?? null,
      total: page.meta.total,
      limit: page.meta.limit,
    },
  };
}

export async function fetchParentTeacherConversationPage(
  currentUserId: string,
  status?: 'open' | 'closed' | 'archived',
  after?: string
): Promise<ConversationPage<ParentTeacherConversation>> {
  const page = await fetchBackendConversationPage(50, after);
  const mapped = page.data.map((row) => mapConversationResponse(row, currentUserId));
  return {
    data: status ? mapped.filter((conversation) => conversation.status === status) : mapped,
    meta: page.meta,
  };
}

export interface ConversationMessagePage {
  data: PTConversationMessage[];
  hasMore: boolean;
  nextCursor: string | null;
}

export async function fetchConversationMessagePage(
  conversationId: string,
  after?: string,
  limit = 50
): Promise<ConversationMessagePage> {
  const { data } = await backendApi.get<{
    data: BackendMessageResponse[];
    hasMore: boolean;
    nextCursor?: string | null;
  }>('/messages', {
    params: {
      conversationId,
      limit,
      ...(after ? { after } : {}),
    },
  });
  if (!Array.isArray(data?.data) || typeof data.hasMore !== 'boolean') {
    throw new Error('Conversation message page has an invalid shape');
  }
  return {
    data: data.data.map(mapMessageResponse),
    hasMore: data.hasMore,
    nextCursor: data.nextCursor ?? null,
  };
}
