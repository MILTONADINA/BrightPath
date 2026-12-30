import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { PlanTemplateDiffViewer } from '@/components/owner/PlanTemplateDiffViewer';

type VersionData = React.ComponentProps<typeof PlanTemplateDiffViewer>['oldVersion'];

const v1: VersionData = {
  name: 'Standard',
  version: 1,
  features: { attendance: true, sms: false, exams: true },
  parameters: { max_students: 500, max_staff: 40 },
  pricing: { monthly: '100.00' },
};
const v2: VersionData = {
  name: 'Standard',
  version: 2,
  features: { attendance: true, sms: true, hostel: true },
  parameters: { max_students: 800, max_staff: 40 },
  pricing: { monthly: '120.00' },
};

function entry(field: string): HTMLElement {
  const label = screen.getByText(field);
  const block = label.parentElement?.parentElement?.parentElement;
  if (!block) throw new Error(`diff entry ${field} not found`);
  return block;
}

describe('PlanTemplateDiffViewer', () => {
  it('shows "No Changes" when both versions are identical', () => {
    render(<PlanTemplateDiffViewer oldVersion={v1} newVersion={{ ...v1 }} />);
    expect(screen.getByText('No Changes')).toBeInTheDocument();
    expect(screen.getByText('The versions are identical')).toBeInTheDocument();
    expect(screen.queryByText('Version Comparison')).toBeNull();
  });

  it('shows "No Changes" for two empty versions', () => {
    render(<PlanTemplateDiffViewer oldVersion={{}} newVersion={{}} />);
    expect(screen.getByText('No Changes')).toBeInTheDocument();
  });

  it('lists exactly the changed, added and removed features, parameters and pricing in order', () => {
    render(<PlanTemplateDiffViewer oldVersion={v1} newVersion={v2} />);
    expect(screen.getByText('Version Comparison')).toBeInTheDocument();
    expect(screen.getByText('Comparing Standard v1 -> v2')).toBeInTheDocument();
    const fields = screen.getAllByText(/^(features|parameters)\.|^pricing$/).map((el) => el.textContent);
    expect(fields).toEqual(['features.sms', 'features.exams', 'features.hostel', 'parameters.max_students', 'pricing']);
    expect(screen.queryByText('features.attendance')).toBeNull();
    expect(screen.queryByText('parameters.max_staff')).toBeNull();
  });

  it('labels each diff with its change type and shows only the values that exist', () => {
    render(<PlanTemplateDiffViewer oldVersion={v1} newVersion={v2} />);
    const sms = entry('features.sms');
    expect(sms).toHaveTextContent('changed');
    expect(sms).toHaveTextContent('Old Valuefalse');
    expect(sms).toHaveTextContent('New Valuetrue');

    const exams = entry('features.exams');
    expect(exams).toHaveTextContent('removed');
    expect(exams).toHaveTextContent('Old Value');
    expect(exams).not.toHaveTextContent('New Value');

    const hostel = entry('features.hostel');
    expect(hostel).toHaveTextContent('added');
    expect(hostel).not.toHaveTextContent('Old Value');
    expect(hostel).toHaveTextContent('New Valuetrue');

    const students = entry('parameters.max_students');
    expect(students).toHaveTextContent('Old Value500');
    expect(students).toHaveTextContent('New Value800');

    const pricing = entry('pricing');
    expect(pricing).toHaveTextContent('changed');
    expect(pricing).toHaveTextContent('"monthly": "100.00"');
    expect(pricing).toHaveTextContent('"monthly": "120.00"');
  });

  it('treats structurally equal nested values as unchanged', () => {
    render(
      <PlanTemplateDiffViewer
        oldVersion={{ version: 1, parameters: { limits: { a: 1 } } }}
        newVersion={{ version: 2, parameters: { limits: { a: 1 } } }}
      />,
    );
    expect(screen.getByText('No Changes')).toBeInTheDocument();
  });
});
