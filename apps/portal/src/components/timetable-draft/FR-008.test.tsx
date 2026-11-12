/**
 * FR-008 (BP-TIMETABLE-DRAFT-001): validation detects teacher, class/cohort, subject,
 * room, resource, overlapping-term, impossible local time, cross-school, timezone and
 * stale-base collisions and the editor reports each one, in text (never colour only),
 * with a jump-to-slot link.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ValidationPanel } from './ValidationPanel';
import { CATEGORY_LABEL, describeValidationIssue, flaggedSlotNos } from './validation-labels';
import { slotAnchorId } from './slot-format';

const REPORT = [
  { type: 'teacher_collision', resource_kind: 'staff', resource_id: 'r1', slot_no: 1, other_slot_no: 2 },
  { type: 'class_collision', resource_kind: 'cohort', resource_id: 'r2', slot_no: 1, other_slot_no: 3 },
  { type: 'subject', slot_no: 4 },
  { type: 'room_collision', resource_kind: 'room', resource_id: 'r3', slot_no: 2, other_slot_no: 3 },
  { type: 'resource_collision', resource_kind: 'resource', resource_id: 'r4', slot_no: 3, other_slot_no: 4 },
  { type: 'overlapping_terms' },
  { type: 'impossible_local_time', slot_no: 4 },
  { type: 'cross_school', kind: 'room', slot_no: 2 },
  { type: 'timezone', reason: 'school_timezone_changed' },
  { type: 'stale_base' },
];

const EXPECTED = [
  'teacher', 'class', 'subject', 'room', 'resource', 'overlapping_term',
  'impossible_local_time', 'cross_school', 'timezone', 'stale_base',
] as const;

describe('FR-008 every collision type is listed with its category and a jump link', () => {
  it('FR-008 maps each server finding type to its required category', () => {
    expect(REPORT.map((issue) => describeValidationIssue(issue).category)).toEqual([...EXPECTED]);
  });

  it('FR-008 lists all ten findings as text, never relying on colour alone', () => {
    render(<ValidationPanel status="failed" issues={REPORT} visibleSlotNos={new Set([1, 2, 3, 4])} />);
    const list = screen.getByRole('list', { name: 'Validation problems' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(REPORT.length);
    EXPECTED.forEach((category, index) => {
      expect(within(items[index]).getByText(CATEGORY_LABEL[category])).toBeInTheDocument();
      expect(items[index]).toHaveAttribute('data-category', category);
    });
    expect(screen.getByRole('alert')).toHaveTextContent('10 problems found. The published timetable is unchanged.');
  });

  it('FR-008 never shows internal resource ids in the copy', () => {
    render(<ValidationPanel status="failed" issues={REPORT} visibleSlotNos={new Set()} />);
    expect(screen.queryByText(/r1|r2|r3|r4/)).not.toBeInTheDocument();
  });

  it('FR-008 the jump link moves focus to the slot in the editor', async () => {
    const target = document.createElement('div');
    target.id = slotAnchorId(2);
    target.tabIndex = -1;
    document.body.appendChild(target);
    const onJump = vi.fn();
    render(
      <ValidationPanel status="failed" issues={[REPORT[3]]} visibleSlotNos={new Set([2, 3])} onJumpToSlot={onJump} />,
    );
    const link = screen.getByRole('link', { name: 'Go to slot 2' });
    expect(link).toHaveAttribute('href', `#${slotAnchorId(2)}`);
    await userEvent.click(link);
    expect(onJump).toHaveBeenCalledWith(2);
    expect(document.activeElement).toBe(target);
    target.remove();
  });

  it('FR-008 a slot not shown in this session is named without a dead link', () => {
    render(<ValidationPanel status="failed" issues={[REPORT[6]]} visibleSlotNos={new Set()} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Slot 4 (not shown in this session)')).toBeInTheDocument();
  });

  it('FR-008 unknown finding types are still listed, never hidden', () => {
    render(<ValidationPanel status="failed" issues={[{ type: 'future_rule', slot_no: 9 }]} visibleSlotNos={new Set()} />);
    expect(screen.getByText(CATEGORY_LABEL.other)).toBeInTheDocument();
  });

  it('FR-008 flags every slot a finding names for the in-grid Clash marker', () => {
    expect([...flaggedSlotNos(REPORT)].sort()).toEqual([1, 2, 3, 4]);
  });

  it('FR-008 a passing validation says so in text', () => {
    render(<ValidationPanel status="passed" issues={[]} visibleSlotNos={new Set()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Validation passed');
  });
});
