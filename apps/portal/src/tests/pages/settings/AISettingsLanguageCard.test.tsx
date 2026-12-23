import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { AISettingsLanguageCard } from '@/pages/settings/AISettingsLanguageCard';

const aiFeatures = [
  { feature_id: 'f1', label: 'Summarisation', description: 'Auto-summarise reports', processing: 'edge' },
  { feature_id: 'f2', label: 'OCR', description: 'Scan mark sheets', processing: 'local' },
];

describe('AISettingsLanguageCard', () => {
  it('defaults both speech languages to English (US) when settings are null', () => {
    render(<AISettingsLanguageCard settings={null} onLanguageChange={vi.fn()} aiFeatures={aiFeatures} />);
    const [tts, stt] = screen.getAllByRole('combobox');
    expect(tts).toHaveTextContent('English (US)');
    expect(stt).toHaveTextContent('English (US)');
  });

  it('shows the saved TTS and STT languages from settings', () => {
    const settings = { default_tts_language: 'sw-KE', default_stt_language: 'fr-FR' };
    render(<AISettingsLanguageCard settings={settings} onLanguageChange={vi.fn()} aiFeatures={aiFeatures} />);
    const [tts, stt] = screen.getAllByRole('combobox');
    expect(tts).toHaveTextContent('Swahili');
    expect(stt).toHaveTextContent('French');
  });

  it('reports a TTS language choice with the default_tts_language key', async () => {
    const onLanguageChange = vi.fn();
    render(<AISettingsLanguageCard settings={null} onLanguageChange={onLanguageChange} aiFeatures={aiFeatures} />);
    fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
    fireEvent.click(await screen.findByRole('option', { name: 'Swahili' }));
    expect(onLanguageChange).toHaveBeenCalledWith('default_tts_language', 'sw-KE');
  });

  it('lists each feature with description and processing location', () => {
    render(<AISettingsLanguageCard settings={null} onLanguageChange={vi.fn()} aiFeatures={aiFeatures} />);
    expect(screen.getByText('Summarisation')).toBeInTheDocument();
    expect(screen.getByText('Auto-summarise reports')).toBeInTheDocument();
    expect(screen.getByText('Processing: Secure Edge')).toBeInTheDocument();
    expect(screen.getByText('OCR')).toBeInTheDocument();
    expect(screen.getByText('Processing: On-device')).toBeInTheDocument();
  });

  it('renders the features card with no feature rows for an empty list', () => {
    render(<AISettingsLanguageCard settings={null} onLanguageChange={vi.fn()} aiFeatures={[]} />);
    expect(screen.getByText('Available AI Features')).toBeInTheDocument();
    expect(screen.queryByText(/Processing:/)).not.toBeInTheDocument();
  });
});
