import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BulkPartialResultAlert } from './BulkPartialResultAlert';

describe('BulkPartialResultAlert', () => {
  it('renders nothing when every item succeeded', () => {
    const { container } = render(
      <BulkPartialResultAlert
        outcomes={[{ requestedId: 'st-1', status: 'succeeded' }]}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('reports the succeeded and failed counts and lists each failed item with its reason', () => {
    render(
      <BulkPartialResultAlert
        outcomes={[
          { requestedId: 'st-1', status: 'succeeded' },
          { requestedId: 'st-2', status: 'failed', reason: 'Duplicate admission number' },
          { requestedId: 'st-3', status: 'failed' },
        ]}
        labelFor={(id) => `Student ${id.toUpperCase()}`}
      />,
    );
    expect(screen.getByText('Partial completion')).toBeInTheDocument();
    expect(screen.getByText(/1 succeeded\. The 2 failed items remain selected for retry\./)).toBeInTheDocument();
    expect(screen.getByText('Student ST-2: Duplicate admission number')).toBeInTheDocument();
    expect(screen.getByText('Student ST-3: Not completed')).toBeInTheDocument();
  });
});
