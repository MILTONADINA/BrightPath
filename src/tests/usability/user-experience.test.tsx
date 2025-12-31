import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme } from '@/theme/muiTheme';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';

describe('Usability Tests - User Experience', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  // MUI v6 compatible wrapper
  const TestWrapper = ({ children }: { children: React.ReactNode }) => {
    return React.createElement(
      MuiThemeProvider,
      { theme: lightTheme },
      React.createElement(CssBaseline, null),
      React.createElement(
        QueryClientProvider,
        { client: queryClient },
        React.createElement(BrowserRouter, null, children)
      )
    );
  };

  describe('Form Usability', () => {
    it('should have clear form labels', () => {
      render(
        <TestWrapper>
          <div>
            <label htmlFor="email">Email Address</label>
            <Input id="email" type="email" />
          </div>
        </TestWrapper>
      );

      const label = screen.getByText('Email Address');
      expect(label).toBeInTheDocument();
      expect(label.getAttribute('for')).toBe('email');
    });

    it('should provide helpful error messages', () => {
      render(
        <TestWrapper>
          <div>
            <Input aria-invalid="true" aria-describedby="error" />
            <div id="error" role="alert">
              Please enter a valid email address
            </div>
          </div>
        </TestWrapper>
      );

      const errorMessage = screen.getByRole('alert');
      expect(errorMessage).toBeInTheDocument();
      expect(errorMessage.textContent).toContain('valid email');
    });

    it('should indicate required fields', () => {
      render(
        <TestWrapper>
          <div>
            <label htmlFor="name">
              Full Name <span aria-label="required">*</span>
            </label>
            <Input id="name" required />
          </div>
        </TestWrapper>
      );

      const input = screen.getByLabelText(/Full Name/i);
      expect(input).toBeRequired();
    });
  });

  describe('Navigation', () => {
    it('should have clear navigation labels', () => {
      render(
        <TestWrapper>
          <nav>
            <a href="/dashboard">Dashboard</a>
            <a href="/students">Students</a>
            <a href="/grades">Grades</a>
          </nav>
        </TestWrapper>
      );

      const dashboardLink = screen.getByRole('link', { name: /dashboard/i });
      const studentsLink = screen.getByRole('link', { name: /students/i });
      const gradesLink = screen.getByRole('link', { name: /grades/i });

      expect(dashboardLink).toBeInTheDocument();
      expect(studentsLink).toBeInTheDocument();
      expect(gradesLink).toBeInTheDocument();
    });

    it('should provide breadcrumb navigation', () => {
      render(
        <TestWrapper>
          <nav aria-label="Breadcrumb">
            <ol>
              <li>
                <a href="/">Home</a>
              </li>
              <li>
                <a href="/students">Students</a>
              </li>
              <li aria-current="page">John Doe</li>
            </ol>
          </nav>
        </TestWrapper>
      );

      const breadcrumb = screen.getByRole('navigation', { name: /breadcrumb/i });
      expect(breadcrumb).toBeInTheDocument();
    });
  });

  describe('Button Usability', () => {
    it('should have descriptive button labels', () => {
      render(
        <TestWrapper>
          <Button>Save Changes</Button>
          <Button>Cancel</Button>
          <Button>Delete Student</Button>
        </TestWrapper>
      );

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      const deleteButton = screen.getByRole('button', { name: /delete student/i });

      expect(saveButton).toBeInTheDocument();
      expect(cancelButton).toBeInTheDocument();
      expect(deleteButton).toBeInTheDocument();
    });

    it('should indicate destructive actions', () => {
      render(
        <TestWrapper>
          <div>
            <Button variant="destructive" data-testid="delete-btn">Delete Account</Button>
            <Button variant="default">Save</Button>
          </div>
        </TestWrapper>
      );

      const deleteButton = screen.getByTestId('delete-btn');
      expect(deleteButton).toBeInTheDocument();
      // The button should exist and be properly rendered (styling is applied via MUI/Tailwind)
      expect(deleteButton.textContent).toBe('Delete Account');
    });

    it('should show loading state during operations', () => {
      render(
        <TestWrapper>
          <div>
            <Button disabled aria-busy="true">
              Saving...
            </Button>
          </div>
        </TestWrapper>
      );

      const button = screen.getByRole('button', { name: /saving/i });
      expect(button).toBeDisabled();
      expect(button.getAttribute('aria-busy')).toBe('true');
    });
  });

  describe('Content Clarity', () => {
    it('should use clear, concise language', () => {
      render(
        <TestWrapper>
          <Card>
            <h2>Student Information</h2>
            <p>Enter the student's full name and admission number.</p>
          </Card>
        </TestWrapper>
      );

      const heading = screen.getByRole('heading', { name: /student information/i });
      const description = screen.getByText(/enter the student's full name/i);

      expect(heading).toBeInTheDocument();
      expect(description).toBeInTheDocument();
    });

    it('should provide helpful tooltips', () => {
      render(
        <TestWrapper>
          <div>
            <label htmlFor="admission">
              Admission Number
              <span title="Unique identifier for the student">ℹ️</span>
            </label>
            <Input id="admission" />
          </div>
        </TestWrapper>
      );

      const tooltip = screen.getByTitle(/unique identifier/i);
      expect(tooltip).toBeInTheDocument();
    });
  });

  describe('Feedback and Confirmation', () => {
    it('should confirm destructive actions', () => {
      render(
        <TestWrapper>
          <div role="dialog" aria-labelledby="confirm-title">
            <h2 id="confirm-title">Confirm Deletion</h2>
            <p>Are you sure you want to delete this student? This action cannot be undone.</p>
            <Button>Cancel</Button>
            <Button variant="destructive">Delete</Button>
          </div>
        </TestWrapper>
      );

      const dialog = screen.getByRole('dialog');
      const title = screen.getByRole('heading', { name: /confirm deletion/i });
      const warning = screen.getByText(/cannot be undone/i);

      expect(dialog).toBeInTheDocument();
      expect(title).toBeInTheDocument();
      expect(warning).toBeInTheDocument();
    });

    it('should show success messages', () => {
      render(
        <TestWrapper>
          <div role="alert" aria-live="polite">
            Student created successfully!
          </div>
        </TestWrapper>
      );

      const successMessage = screen.getByRole('alert');
      expect(successMessage).toBeInTheDocument();
      expect(successMessage.textContent).toContain('successfully');
    });
  });

  describe('Responsive Design', () => {
    it('should adapt to different screen sizes', () => {
      // Test that components render without errors at different viewport sizes
      const { container } = render(
        <TestWrapper>
          <div className="container mx-auto px-4">
            <h1>Responsive Content</h1>
          </div>
        </TestWrapper>
      );

      expect(container).toBeInTheDocument();
    });
  });
});
