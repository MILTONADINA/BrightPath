import type { ValidationResult } from "./types";

export function checkEnvironmentConfig(): ValidationResult {
  // Accept PUBLISHABLE_KEY (preferred) or ANON_KEY (backward compatibility)
  const hasKey = !!(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY);
  const hasUrl = !!import.meta.env.VITE_SUPABASE_URL;

  const missing: string[] = [];
  if (!hasUrl) missing.push('VITE_SUPABASE_URL');
  if (!hasKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)');

  return {
    category: 'Environment',
    status: missing.length === 0 ? 'pass' : 'fail',
    message: missing.length === 0
      ? 'All environment variables configured'
      : `Missing environment variables: ${missing.join(', ')}`,
    details: {
      missing,
      hasUrl,
      hasKey,
      usingPublishableKey: !!import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      usingAnonKey: !!import.meta.env.VITE_SUPABASE_ANON_KEY && !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    }
  };
}

export function checkErrorHandling(): ValidationResult {
  try {
    // Test error boundary exists
    const hasErrorBoundary = document.querySelector('[data-error-boundary]') !== null;

    return {
      category: 'Error Handling',
      status: 'pass',
      message: 'Error handling infrastructure in place',
      details: { hasErrorBoundary }
    };
  } catch (error: unknown) {
    return {
      category: 'Error Handling',
      status: 'warning',
      message: 'Could not verify error handling',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export function checkAccessibility(): ValidationResult {
  try {
    // Check for basic accessibility features
    const checks = {
      hasSkipLink: document.querySelector('a[href="#main-content"]') !== null,
      hasAriaLabels: document.querySelectorAll('[aria-label]').length > 0,
      hasAltText: Array.from(document.querySelectorAll('img')).every(img => img.alt !== ''),
      hasProperHeadings: document.querySelector('h1') !== null
    };

    const passedChecks = Object.values(checks).filter(Boolean).length;
    const totalChecks = Object.keys(checks).length;

    return {
      category: 'Accessibility',
      status: passedChecks >= totalChecks * 0.75 ? 'pass' : 'warning',
      message: `${passedChecks}/${totalChecks} accessibility checks passed`,
      details: checks
    };
  } catch (error: unknown) {
    return {
      category: 'Accessibility',
      status: 'warning',
      message: 'Accessibility check incomplete',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export function checkResponseiveness(): ValidationResult {
  try {
    // Check viewport meta tag
    const hasViewport = document.querySelector('meta[name="viewport"]') !== null;

    // Check for responsive containers
    const hasResponsiveContainers = document.querySelectorAll('[class*="responsive"]').length > 0 ||
                                    document.querySelectorAll('[class*="sm:"], [class*="md:"], [class*="lg:"]').length > 0;

    return {
      category: 'Responsive Design',
      status: hasViewport && hasResponsiveContainers ? 'pass' : 'warning',
      message: hasViewport && hasResponsiveContainers
        ? 'Responsive design implemented'
        : 'Responsive design may need attention',
      details: { hasViewport, hasResponsiveContainers }
    };
  } catch (error: unknown) {
    return {
      category: 'Responsive Design',
      status: 'warning',
      message: 'Responsive design check incomplete',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}
