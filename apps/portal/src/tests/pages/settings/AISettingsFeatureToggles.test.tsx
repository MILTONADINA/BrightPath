import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { AISettingsFeatureToggles } from '@/pages/settings/AISettingsFeatureToggles';

const LABELS = [
  'Summaries & Digests',
  'Templates & Rewrites',
  'Anomaly Detection & Risk Radar',
  'Mark Sheet OCR',
  'Text-to-Speech & Speech-to-Text',
  'Flashcards, Cloze Tests, Study Planner',
  'Student Privacy Mode',
];

describe('AISettingsFeatureToggles', () => {
  it('defaults every feature and privacy switch to ON when settings are not loaded', () => {
    render(<AISettingsFeatureToggles settings={null} onToggle={vi.fn()} isSaving={false} />);
    expect(screen.getByText('AI Features')).toBeInTheDocument();
    expect(screen.getByText('Privacy & Safety')).toBeInTheDocument();
    for (const label of LABELS) {
      expect(screen.getByLabelText(label)).toBeChecked();
    }
  });

  it('reflects each stored setting on its labelled switch', () => {
    const settings = {
      summaries_enabled: true,
      templates_enabled: false,
      heuristics_enabled: true,
      ocr_enabled: false,
      speech_enabled: true,
      study_aids_enabled: false,
      student_privacy_mode: false,
    };
    render(<AISettingsFeatureToggles settings={settings} onToggle={vi.fn()} isSaving={false} />);
    expect(screen.getByLabelText('Summaries & Digests')).toBeChecked();
    expect(screen.getByLabelText('Templates & Rewrites')).not.toBeChecked();
    expect(screen.getByLabelText('Mark Sheet OCR')).not.toBeChecked();
    expect(screen.getByLabelText('Text-to-Speech & Speech-to-Text')).toBeChecked();
    expect(screen.getByLabelText('Flashcards, Cloze Tests, Study Planner')).not.toBeChecked();
    expect(screen.getByLabelText('Student Privacy Mode')).not.toBeChecked();
  });

  it('calls onToggle with the settings key and the new value', () => {
    const onToggle = vi.fn();
    render(<AISettingsFeatureToggles settings={{ ocr_enabled: false }} onToggle={onToggle} isSaving={false} />);
    fireEvent.click(screen.getByLabelText('Mark Sheet OCR'));
    expect(onToggle).toHaveBeenCalledWith('ocr_enabled', true);
    fireEvent.click(screen.getByLabelText('Student Privacy Mode'));
    expect(onToggle).toHaveBeenCalledWith('student_privacy_mode', false);
  });

  it('disables every switch while saving', () => {
    render(<AISettingsFeatureToggles settings={null} onToggle={vi.fn()} isSaving={true} />);
    for (const label of LABELS) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
  });
});
