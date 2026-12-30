import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} type={type} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { RoomConfigDialog } from '@/components/exams/RoomConfigDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('RoomConfigDialog', () => {
  const defaultRooms = [
    { id: 'r1', name: 'Hall A', capacity: 100, rows: 10, columns: 10 },
  ];
  const mockSetRooms = vi.fn();
  const mockOnOpenChange = vi.fn();

  const defaultProps = {
    open: true,
    onOpenChange: mockOnOpenChange,
    rooms: defaultRooms,
    setRooms: mockSetRooms,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the dialog title', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByText('Configure Examination Rooms')).toBeInTheDocument();
  });

  it('displays existing rooms', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByText('Hall A')).toBeInTheDocument();
  });

  it('shows capacity info for existing room', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByText(/Capacity: 100/)).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<RoomConfigDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows "Add New Room" section', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByText('Add New Room')).toBeInTheDocument();
  });

  it('shows Room Name input placeholder', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByPlaceholderText('e.g., Hall A')).toBeInTheDocument();
  });

  it('calls onOpenChange when Done button is clicked', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    const doneButton = screen.getByText('Done');
    fireEvent.click(doneButton);
    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows Remove button for each existing room', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByText('Remove')).toBeInTheDocument();
  });

  it('calls setRooms when Remove is clicked', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    const removeBtn = screen.getByText('Remove');
    fireEvent.click(removeBtn);
    expect(mockSetRooms).toHaveBeenCalledWith([]);
  });

  it('Add Room button is disabled when no name entered', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    const addBtn = screen.getByText('Add Room');
    expect(addBtn).toBeDisabled();
  });

  it('lists no rooms for an empty list and adds a typed room with the default 10x10 layout', () => {
    wrap(<RoomConfigDialog {...defaultProps} rooms={[]} />);
    expect(screen.queryByText('Remove')).toBeNull();
    expect(screen.queryByText(/Capacity:/)).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('e.g., Hall A'), { target: { value: 'Room B' } });
    fireEvent.click(screen.getByText('Add Room'));
    expect(mockSetRooms).toHaveBeenCalledWith([
      { id: expect.any(String), name: 'Room B', capacity: 100, rows: 10, columns: 10 },
    ]);
  });

  it('shows "Current Rooms" section heading', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByText('Current Rooms')).toBeInTheDocument();
  });

  it('shows Rows and Columns labels', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    expect(screen.getByText('Rows')).toBeInTheDocument();
    expect(screen.getByText('Columns')).toBeInTheDocument();
  });

  it('enables Add Room button when name is typed', () => {
    wrap(<RoomConfigDialog {...defaultProps} />);
    const nameInput = screen.getByPlaceholderText('e.g., Hall A');
    fireEvent.change(nameInput, { target: { value: 'Room B' } });
    const addBtn = screen.getByText('Add Room');
    expect(addBtn).not.toBeDisabled();
  });
});
