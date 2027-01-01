/** The placement routes as the backend answers them, for the screen tests. */
export const PATH = '/tvet/placement-record-requests';

export const draft = (id: string, over: Record<string, unknown> = {}) => ({
  id, author_id: 'colleague', decision: null, version: 1, newest: true,
  drafted_at: '2026-03-01T00:00:00.000Z',
  payload: { attachmentId: 'a1', partnerId: 'p1', baseVersion: 0, withdrawn: false }, ...over,
});

const page = (data: unknown[], next_cursor: string | null = null) => ({ data: { data, next_cursor } });

export interface Served {
  rows?: unknown[];
  mayReview?: boolean;
  attachments?: unknown[];
  partners?: unknown[];
}

type Config = { params: Record<string, unknown> };

/** Partners answer over two pages, so a picker that reads one page is seen. */
export const server = ({ rows = [], mayReview = false, attachments, partners }: Served = {}) =>
  async (url: string, config: Config) => {
    if (url === PATH) return { data: { data: rows, next_cursor: null, may_review: mayReview } };
    const { kind, after_id } = config.params;
    if (kind === 'attachment') return page(attachments ?? [{ id: 'a1', label: 'First site', record_version: 2 }]);
    if (kind === 'evidence') return page([{ id: 'plan:e1', label: 'Plan version 1' }]);
    if (partners) return page(partners);
    return after_id ? page([{ id: 'p2', label: 'Second page partner' }]) : page([{ id: 'p1', label: 'Partner' }], 'p1');
  };
