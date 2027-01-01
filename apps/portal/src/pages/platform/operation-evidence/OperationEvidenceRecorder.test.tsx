import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { OperationEvidenceRecorder } from './OperationEvidenceRecorder';

// Feature 55 US-55.5 (J140): the operator picks an operation from the list and a
// result file; only its digest and kind are sent, one intent per content.
// G5.2 / INV-VERIFY-191: no answer, 408 and 5xx stay unconfirmed and retry the
// same intent; a coded 4xx refusal is shown.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('./operator-evidence-api', async (original) => ({
  ...(await original<typeof import('./operator-evidence-api')>()),
  fileDigest: () => Promise.resolve('a'.repeat(64)),
}));

const detail = {
  operation_id: 'students.create',
  build_identified: true,
  verdict: { links: { requirement: 'missing' }, evidence: { contract_test: 'missing' } },
  records: [],
};

async function pick(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByRole('option', { name: option }));
}

describe('US-55.5 OperationEvidenceRecorder', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.endsWith('catalogue') ? { data: ['students.create'], next_cursor: null } : detail,
      }),
    );
  });

  it.each([
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a 408', { response: { status: 408 } }],
    ['a 503', { response: { status: 503 } }],
  ])('records digest and kind only, and keeps the intent after %s', async (_case, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: {} });
    render(<OperationEvidenceRecorder onRecorded={() => undefined} />);
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Operation' })).not.toHaveAttribute('aria-disabled'));
    await pick('Operation', 'students.create');
    expect(await screen.findByText('requirement: missing')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Result file'), {
      target: { files: [new File(['ok'], 'result.txt')] },
    });
    const button = await screen.findByRole('button', { name: 'Record' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByText(/No answer from the server/)).toBeInTheDocument();
    fireEvent.click(button);
    expect(await screen.findByText('Recorded for the running build.')).toBeInTheDocument();
    const [first, second] = post.mock.calls.map((call) => call[1]);
    expect(first).toEqual({
      intent_id: expect.any(String),
      operation_id: 'students.create',
      link_kind: 'requirement',
      result_digest: 'a'.repeat(64),
    });
    expect(second.intent_id).toBe(first.intent_id);
  });

  it('shows a coded refusal in plain words', async () => {
    post.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: 'OPERATION_EVIDENCE_STALE_OR_REUSED' } } },
    });
    render(<OperationEvidenceRecorder onRecorded={() => undefined} />);
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Operation' })).not.toHaveAttribute('aria-disabled'));
    await pick('Operation', 'students.create');
    fireEvent.change(await screen.findByLabelText('Result file'), {
      target: { files: [new File(['ok'], 'result.txt')] },
    });
    const button = await screen.findByRole('button', { name: 'Record' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByText(/Another record is current/)).toBeInTheDocument();
  });

  it('keeps the intent of a content that was edited and then put back', async () => {
    post.mockRejectedValue({ response: { status: 503 } });
    render(<OperationEvidenceRecorder onRecorded={() => undefined} />);
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Operation' })).not.toHaveAttribute('aria-disabled'));
    await pick('Operation', 'students.create');
    fireEvent.change(await screen.findByLabelText('Result file'), {
      target: { files: [new File(['ok'], 'result.txt')] },
    });
    const button = await screen.findByRole('button', { name: 'Record' });
    const send = async (kind: string) => {
      await pick('Link kind', kind);
      await waitFor(() => expect(button).toBeEnabled());
      const before = post.mock.calls.length;
      fireEvent.click(button);
      await waitFor(() => expect(post.mock.calls.length).toBe(before + 1));
      await waitFor(() => expect(button).toBeEnabled());
    };
    await send('requirement');
    await send('acceptance');
    await send('requirement');
    const ids = post.mock.calls.map((call) => call[1].intent_id);
    expect(ids[1]).not.toBe(ids[0]);
    expect(ids[2]).toBe(ids[0]);
  });
});
