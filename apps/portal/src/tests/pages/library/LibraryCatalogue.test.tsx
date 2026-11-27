import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import {
  classifyCatalogueError,
  decodeCataloguePage,
  type CatalogueTitle,
} from '@/lib/api/library/catalogue';

expect.extend(toHaveNoViolations);

interface CatalogueQueryState {
  isPending: boolean;
  error: unknown;
  data?: { pages: Array<{ titles: CatalogueTitle[] }> };
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
  refetch: () => Promise<unknown>;
}

const fetchNextPage = vi.fn(async () => undefined);
const refetch = vi.fn(async () => undefined);
let state: CatalogueQueryState;
let online = true;

vi.mock('@/hooks/useLibraryCatalogue', () => ({
  useLibraryCatalogue: () => state,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({
  useOnlineStatus: () => online,
}));

import LibraryCatalogue from '@/pages/library/LibraryCatalogue';

const title = (over: Partial<CatalogueTitle> = {}): CatalogueTitle => ({
  id: 't1',
  title: 'Atlas of Rivers',
  author: 'A. Mensah',
  isbn: null,
  category: 'reference',
  language: 'en',
  copies_total: 3,
  copies_available: 1,
  ...over,
});

function setState(over: Partial<CatalogueQueryState>) {
  state = {
    isPending: false,
    error: null,
    data: { pages: [{ titles: [title()] }] },
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage,
    refetch,
    ...over,
  };
}

beforeEach(() => {
  online = true;
  fetchNextPage.mockClear();
  refetch.mockClear();
  setState({});
});

describe('FR-006 library catalogue states', () => {
  it('FR-006 loading names its state to assistive technology', () => {
    setState({ isPending: true, data: undefined });
    render(<LibraryCatalogue />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading titles');
  });

  it('FR-006 empty says "No titles yet" and shows no table', () => {
    setState({ data: { pages: [{ titles: [] }] } });
    render(<LibraryCatalogue />);
    expect(screen.getByText('No titles yet')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('FR-006 an error shows the request id and a retry that refetches', () => {
    setState({
      data: undefined,
      error: { response: { status: 500, headers: { 'x-request-id': 'req-77' } } },
    });
    render(<LibraryCatalogue />);
    expect(screen.getByRole('alert')).toHaveTextContent('Request ID: req-77');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('FR-006 a 403 is denied, not empty and not a generic error', () => {
    setState({ data: undefined, error: { response: { status: 403 } } });
    render(<LibraryCatalogue />);
    expect(screen.getByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByText('No titles yet')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('FR-005 FR-006 the release gate 404 LIBRARY_NOT_RELEASED shows the denied state, not a load error with a retry', () => {
    setState({
      data: undefined,
      error: {
        response: {
          status: 404,
          data: { error: { code: 'LIBRARY_NOT_RELEASED', message: 'Not found' } },
          headers: { 'x-request-id': 'req-404' },
        },
      },
    });
    render(<LibraryCatalogue />);
    expect(screen.getByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByText('The catalogue could not be loaded')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Library titles' })).toBeNull();
    expect(screen.queryByText('No titles yet')).toBeNull();
  });

  it('FR-006 offline shows a banner that says nothing is queued and disables paging', () => {
    online = false;
    setState({ hasNextPage: true });
    render(<LibraryCatalogue />);
    // The loaded-count status sits beside the offline banner, so pick the banner by its text.
    expect(
      screen.getAllByRole('status').find((s) => /Nothing is saved or queued/.test(s.textContent ?? '')),
    ).toHaveTextContent('Nothing is saved or queued');
    expect(
      screen.getByRole('button', { name: 'Load more titles' }),
    ).toBeDisabled();
  });

  it('FR-006 availability is text plus an icon and comes from the derived fields', () => {
    setState({
      data: {
        pages: [
          {
            titles: [
              title(),
              title({ id: 't2', title: 'Biology', copies_available: 0 }),
              title({ id: 't3', title: 'Poetry', copies_total: 0, copies_available: 0 }),
            ],
          },
        ],
      },
    });
    render(<LibraryCatalogue />);
    expect(screen.getByText('1 of 3 copies available')).toBeTruthy();
    expect(screen.getByText('None available (3 copies)')).toBeTruthy();
    expect(screen.getByText('No copies registered')).toBeTruthy();
  });

  it('FR-006 a title in any script renders in full with its language and the next page loads on request', () => {
    setState({
      data: {
        pages: [{ titles: [title({ title: 'ሰዓሊው እና ወንዙ', language: 'am' })] }],
      },
      hasNextPage: true,
    });
    render(<LibraryCatalogue />);
    const cell = screen.getByRole('rowheader', { name: 'ሰዓሊው እና ወንዙ' });
    expect(cell.getAttribute('lang')).toBe('am');
    fireEvent.click(screen.getByRole('button', { name: 'Load more titles' }));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('FR-006 the populated, empty and denied screens have no axe violations', async () => {
    const populated = render(<LibraryCatalogue />);
    expect(await runAxe(populated.container)).toHaveNoViolations();
    populated.unmount();
    setState({ data: { pages: [{ titles: [] }] } });
    const empty = render(<LibraryCatalogue />);
    expect(await runAxe(empty.container)).toHaveNoViolations();
    empty.unmount();
    setState({ data: undefined, error: { response: { status: 403 } } });
    const denied = render(<LibraryCatalogue />);
    expect(await runAxe(denied.container)).toHaveNoViolations();
  });
});

describe('FR-006 catalogue response decoding', () => {
  const page = {
    data: [{ id: 'a', title: 'T', copies_total: 2, copies_available: 1 }],
    meta: { nextCursor: 'c1', total: 40 },
  };

  it('FR-006 decodes a page and one extra envelope level and keeps the cursor', () => {
    expect(decodeCataloguePage(page).nextCursor).toBe('c1');
    expect(decodeCataloguePage({ success: true, data: page })).toMatchObject({
      total: 40,
      titles: [{ id: 'a', copies_available: 1, author: null }],
    });
  });

  it('FR-006 refuses a body that is not a page instead of showing an empty catalogue', () => {
    expect(() => decodeCataloguePage({ data: 'x' })).toThrow();
    expect(() => decodeCataloguePage(null)).toThrow();
  });

  it('FR-006 classifies 401/403 as denied, offline without a response as offline, anything else as an error', () => {
    expect(classifyCatalogueError({ response: { status: 401 } }, true).kind).toBe('denied');
    expect(classifyCatalogueError(new Error('Network Error'), false).kind).toBe('offline');
    expect(classifyCatalogueError({ response: { status: 500 } }, false).kind).toBe('error');
    expect(classifyCatalogueError(new Error('boom'), true).kind).toBe('error');
  });

  it('FR-005 classifies the release-gate 404 codes as denied and keeps a codeless 404 an error', () => {
    const gate = (code: string) => ({ response: { status: 404, data: { error: { code } } } });
    expect(classifyCatalogueError(gate('LIBRARY_NOT_RELEASED'), true)).toEqual({ kind: 'denied', requestId: null });
    expect(classifyCatalogueError(gate('RELEASE.OPERATION.DISABLED'), true).kind).toBe('denied');
    expect(classifyCatalogueError({ response: { status: 404, data: { code: 'LIBRARY_NOT_RELEASED' } } }, true).kind).toBe('denied');
    expect(classifyCatalogueError({ response: { status: 404 } }, true).kind).toBe('error');
    expect(classifyCatalogueError({ response: { status: 403, data: { error: { code: 'LIBRARY_UNLISTED' } } } }, true).kind).toBe('denied');
  });
});
