import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const mockFileUploadState = { isUploading: false };
vi.mock('@/hooks/useFileUpload', () => ({
  useFileUpload: () => ({
    uploadFile: vi.fn().mockResolvedValue('https://example.com/photo.jpg'),
    deleteFile: vi.fn().mockResolvedValue(true),
    isUploading: mockFileUploadState.isUploading,
  }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, asChild, type, ...props }: any) => {
    if (asChild) return <span>{children}</span>;
    return (
      <button onClick={onClick} disabled={disabled} type={type} data-testid="button" {...props}>
        {children}
      </button>
    );
  },
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children }: any) => <div data-testid="avatar">{children}</div>,
  AvatarImage: ({ src, alt }: any) => <img src={src} alt={alt} data-testid="avatar-image" />,
  AvatarFallback: ({ children }: any) => <span data-testid="avatar-fallback">{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, accept, onChange, disabled, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      id={id}
      type={type}
      accept={accept}
      onChange={onChange}
      disabled={disabled}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor} data-testid="photo-label">{children}</label>,
}));

import { StudentPhotoUpload } from '@/components/students/StudentPhotoUpload';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  studentId: 'student-123',
  studentName: 'John Doe',
  currentPhotoUrl: undefined,
  onPhotoUpdated: vi.fn(),
};

describe('StudentPhotoUpload', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders avatar', () => {
    wrap(<StudentPhotoUpload {...defaultProps} />);
    expect(screen.getByTestId('avatar')).toBeTruthy();
  });

  it('renders avatar fallback with initials', () => {
    wrap(<StudentPhotoUpload {...defaultProps} />);
    expect(screen.getByTestId('avatar-fallback')).toBeTruthy();
    expect(screen.getByTestId('avatar-fallback').textContent).toBe('JD');
  });

  it('renders only first two initials', () => {
    wrap(<StudentPhotoUpload {...defaultProps} studentName="John Michael Doe" />);
    expect(screen.getByTestId('avatar-fallback').textContent).toBe('JM');
  });

  it('renders file input with correct attributes', () => {
    wrap(<StudentPhotoUpload {...defaultProps} />);
    const input = screen.getByTestId('input-photo-upload-student-123') as HTMLInputElement;
    expect(input.type).toBe('file');
    expect(input.accept).toBe('image/*');
  });

  it('renders Upload Photo text', () => {
    wrap(<StudentPhotoUpload {...defaultProps} />);
    expect(screen.getByText('Upload Photo')).toBeTruthy();
  });

  it('renders size limit text', () => {
    wrap(<StudentPhotoUpload {...defaultProps} />);
    expect(screen.getByText(/Maximum size: 5MB/)).toBeTruthy();
  });

  it('renders formats info text', () => {
    wrap(<StudentPhotoUpload {...defaultProps} />);
    expect(screen.getByText(/JPG, PNG, WebP/)).toBeTruthy();
  });

  it('does not render Remove button when no photo URL', () => {
    wrap(<StudentPhotoUpload {...defaultProps} currentPhotoUrl={undefined} />);
    expect(screen.queryByText('Remove')).toBeNull();
  });

  it('renders Remove button when photo URL exists', () => {
    wrap(<StudentPhotoUpload {...defaultProps} currentPhotoUrl="https://example.com/photo.jpg" />);
    expect(screen.getByText('Remove')).toBeTruthy();
  });

  it('renders avatar image when photo URL provided', () => {
    wrap(<StudentPhotoUpload {...defaultProps} currentPhotoUrl="https://example.com/photo.jpg" />);
    const img = screen.getByTestId('avatar-image') as HTMLImageElement;
    expect(img.src).toBe('https://example.com/photo.jpg');
  });

  it('shows Uploading when isUploading', () => {
    mockFileUploadState.isUploading = true;
    wrap(<StudentPhotoUpload {...defaultProps} />);
    expect(screen.getByText('Uploading...')).toBeTruthy();
    mockFileUploadState.isUploading = false;
  });

  it('file input id matches student ID', () => {
    wrap(<StudentPhotoUpload {...defaultProps} />);
    expect(screen.getByTestId('input-photo-upload-student-123')).toBeTruthy();
  });
});
