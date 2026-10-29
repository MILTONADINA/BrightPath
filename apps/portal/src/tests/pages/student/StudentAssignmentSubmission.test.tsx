import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, ...props }: any) => <textarea value={value} onChange={onChange} {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

import { StudentAssignmentSubmission } from '@/pages/student/StudentAssignmentSubmission';
import { double } from '../../helpers/test-double';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const dropzoneMock = {
  getRootProps: () => ({ onClick: vi.fn() }),
  getInputProps: () => ({}),
  isDragActive: false,
};

const assignment = {
  id: 'a1',
  title: 'Test Assignment',
  require_text_entry: true,
  require_file_upload: false,
  allowed_file_types: ['pdf', 'docx'],
  max_file_size_mb: 10,
  max_files: 3,
};

const baseProps = {
  assignment,
  submission: null,
  canSubmit: true,
  textContent: '',
  setTextContent: vi.fn(),
  submissionNotes: '',
  setSubmissionNotes: vi.fn(),
  uploadedFiles: [],
  removeUploadedFile: vi.fn(),
  handleDeleteExistingFile: vi.fn(),
  handleSaveDraft: vi.fn(),
  saveDraftPending: false,
  setShowSubmitDialog: vi.fn(),
  dropzone: dropzoneMock,
};

describe('StudentAssignmentSubmission', () => {
  it('renders editable form when canSubmit is true', () => {
    const { getByText } = wrap(<StudentAssignmentSubmission {...baseProps} />);
    expect(getByText('Your Submission')).toBeTruthy();
  });

  it('renders save draft button', () => {
    const { getByText } = wrap(<StudentAssignmentSubmission {...baseProps} />);
    expect(getByText('Save Draft')).toBeTruthy();
  });

  it('renders submit assignment button', () => {
    const { getByText } = wrap(<StudentAssignmentSubmission {...baseProps} />);
    expect(getByText('Submit Assignment')).toBeTruthy();
  });

  it('renders saving state when saveDraftPending', () => {
    const { getByText } = wrap(<StudentAssignmentSubmission {...baseProps} saveDraftPending={true} />);
    expect(getByText('Saving...')).toBeTruthy();
  });

  it('renders read-only view for submitted assignment', () => {
    const props = {
      ...baseProps,
      canSubmit: false,
      submission: {
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        is_late: false,
        text_content: 'My answer here',
        files: [],
      },
    };
    const { getByText } = wrap(<StudentAssignmentSubmission {...props} />);
    expect(getByText('Submitted Successfully')).toBeTruthy();
  });

  /**
   * The RESPONSE column is `submission_text`. `text_content` is the request
   * DTO's name (save-draft.dto.ts / create-submission.dto.ts translate it on
   * write) and never comes back — so this view rendered nothing, and the
   * detail page's editor reloaded EMPTY and then saved that emptiness over the
   * student's answer. The old fixture used the request name, which is why the
   * mismatch was invisible here.
   */
  it('REGRESSION: shows submitted text from the WIRE column', () => {
    const props = {
      ...baseProps,
      canSubmit: false,
      submission: {
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        is_late: false,
        submission_text: 'My brilliant answer',
        files: [],
      },
    };
    const { getByText } = wrap(<StudentAssignmentSubmission {...props} />);
    expect(getByText('My brilliant answer')).toBeTruthy();
  });

  it('does not resurrect the request-only field name', () => {
    const props = {
      ...baseProps,
      canSubmit: false,
      submission: {
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        is_late: false,
        // The name the endpoint never sends.
        text_content: 'should not render',
        files: [],
      },
    };
    const { queryByText } = wrap(<StudentAssignmentSubmission {...(props as never)} />);
    expect(queryByText('should not render')).toBeNull();
  });

  it('renders nothing when not canSubmit and no submission', () => {
    const props = { ...baseProps, canSubmit: false, submission: null };
    const { container } = wrap(<StudentAssignmentSubmission {...props} />);
    // Component returns null — the wrapper renders but no card content
    expect(container.querySelector('[data-testid="card"]')).toBeNull();
  });

  it('renders uploaded files list', () => {
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const props = { ...baseProps, uploadedFiles: [file] };
    const { getByText } = wrap(<StudentAssignmentSubmission {...props} />);
    expect(getByText('test.pdf')).toBeTruthy();
  });

  describe('attachments (INV-STORAGE-006 read views)', () => {
    type Props = React.ComponentProps<typeof StudentAssignmentSubmission>;
    const submitted = (files: unknown[]) => ({
      ...baseProps,
      canSubmit: false,
      submission: {
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        is_late: false,
        submission_text: 'answer',
        files,
      },
    });

    it('opens the per-read capability for a servable file by its name', () => {
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const { getByText, getByLabelText } = wrap(
        <StudentAssignmentSubmission
          {...(double<Props>(submitted([
            {
              id: 'sf-1',
              name: 'essay.pdf',
              url: 'https://signed.example/essay?token=t',
              ingestState: 'usable',
            },
          ])))}
        />,
      );
      expect(getByText('essay.pdf')).toBeTruthy();
      fireEvent.click(getByLabelText('Download essay.pdf'));
      expect(openSpy).toHaveBeenCalledWith(
        'https://signed.example/essay?token=t',
        '_blank',
        'noopener,noreferrer',
      );
      openSpy.mockRestore();
    });

    it('disables download for a file the backend will not serve', () => {
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const { getByLabelText } = wrap(
        <StudentAssignmentSubmission
          {...(double<Props>(submitted([
            { id: 'sf-2', name: 'pending.pdf', url: null, ingestState: 'quarantined' },
          ])))}
        />,
      );
      const button = getByLabelText('Download pending.pdf') as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      fireEvent.click(button);
      expect(openSpy).not.toHaveBeenCalled();
      openSpy.mockRestore();
    });
  });
});
