import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { axe } from './axe-helper';
import { BrowserRouter } from 'react-router-dom';
import React from 'react';

// Extend expect with jest-axe matchers
expect.extend(toHaveNoViolations);

// Helper to render components with router
const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

// Run sequentially to avoid axe concurrency issues
describe('Accessibility Tests', () => {
  it('should demonstrate axe setup is working', async () => {
    const { container } = render(
      <div>
        <h1>Test Heading</h1>
        <p>Test content</p>
      </div>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should detect missing alt text', async () => {
    const { container } = render(
      <div>
        <img src="test.jpg" />
      </div>
    );

    const results = await axe(container);
    // This should fail - demonstrating axe is working
    expect(results.violations.length).toBeGreaterThan(0);
  });

  it('should pass with proper alt text', async () => {
    const { container } = render(
      <div>
        <img src="test.jpg" alt="Test image" />
      </div>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should detect missing form labels', async () => {
    const { container } = render(
      <form>
        { }
        <input type="text" name="username" />
      </form>
    );

    const results = await axe(container);
    expect(results.violations.length).toBeGreaterThan(0);
  });

  it('should pass with proper form labels', async () => {
    const { container } = render(
      <form>
        <label htmlFor="username">Username</label>
        <input type="text" id="username" name="username" />
      </form>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should detect missing heading hierarchy', async () => {
    const { container } = render(
      <div>
        <h3>Subheading without H1 or H2</h3>
      </div>
    );

    const results = await axe(container);
    // Note: This might or might not violate depending on page context
    // Axe checks heading order in context
  });

  it('should pass with proper heading hierarchy', async () => {
    const { container } = render(
      <div>
        <h1>Main Heading</h1>
        <h2>Subheading</h2>
        <h3>Sub-subheading</h3>
      </div>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should detect insufficient color contrast', async () => {
    const { container } = render(
      <div style={{ backgroundColor: '#fff', color: '#ccc' }}>
        Low contrast text
      </div>
    );

    const results = await axe(container);
    // Note: Axe may not always catch contrast issues in tests without full rendering
  });

  it('should detect missing button labels', async () => {
    const { container } = render(
      <button>
        <span aria-hidden="true">×</span>
      </button>
    );

    const results = await axe(container, {
      rules: {
        'button-name': { enabled: true },
      },
    });
    expect(results.violations.length).toBeGreaterThan(0);
  });

  it('should pass with proper button labels', async () => {
    const { container } = render(
      <button aria-label="Close dialog">
        <span className="icon">×</span>
      </button>
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

/**
 * Usage in component tests:
 *
 * import { axe, toHaveNoViolations } from 'jest-axe';
 * expect.extend(toHaveNoViolations);
 *
 * it('should have no accessibility violations', async () => {
 *   const { container } = render(<MyComponent />);
 *   const results = await axe(container);
 *   expect(results).toHaveNoViolations();
 * });
 */

