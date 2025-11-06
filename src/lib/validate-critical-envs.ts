/**
 * Critical Environment Variable Validation
 *
 * Validates critical environment variables required for production.
 * Fails fast in production if any are missing.
 *
 * This prevents runtime errors and provides clear error messages.
 */

interface ValidationResult {
  valid: boolean;
  missing: string[];
  errors: string[];
}

/**
 * Validate critical environment variables
 *
 * @param failFast - If true, throw error in production on validation failure
 * @returns Validation result
 */
export function validateCriticalEnvs(failFast = true): ValidationResult {
  const isProduction = import.meta.env.PROD;
  const missing: string[] = [];
  const errors: string[] = [];

  // Critical variables (required in all environments)
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

  // Try to extract PROJECT_ID from URL if not provided
  // URL format: https://<project-id>.supabase.co
  let projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  if (!projectId && supabaseUrl) {
    const match = supabaseUrl.match(/https?:\/\/([a-z0-9]+)\.supabase\.co/);
    if (match && match[1]) {
      projectId = match[1];
      // Environment logging removed per ESLint no-console rule
    }
  }

  const criticalVars = {
    VITE_SUPABASE_URL: supabaseUrl,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    VITE_SUPABASE_PROJECT_ID: projectId,
  };

  // Check for missing critical variables
  if (!criticalVars.VITE_SUPABASE_URL || criticalVars.VITE_SUPABASE_URL.trim() === '') {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!criticalVars.VITE_SUPABASE_PUBLISHABLE_KEY || criticalVars.VITE_SUPABASE_PUBLISHABLE_KEY.trim() === '') {
    missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  }
  // PROJECT_ID warning only if we couldn't extract it and it's not set
  if (!criticalVars.VITE_SUPABASE_PROJECT_ID || criticalVars.VITE_SUPABASE_PROJECT_ID.trim() === '') {
    if (import.meta.env.DEV) {
      console.warn('[Env] VITE_SUPABASE_PROJECT_ID is not set and could not be extracted from URL. Some features may not work correctly.');
    } else {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn('[Env] VITE_SUPABASE_PROJECT_ID is not set and could not be extracted from URL. Some features may not work correctly.');
      }).catch(() => {});
    }
  }

  // Validate URL format
  if (supabaseUrl && !supabaseUrl.match(/^https?:\/\/.+/)) {
    errors.push('VITE_SUPABASE_URL must be a valid URL (starting with http:// or https://)');
  }

  // Production-only requirements
  if (isProduction) {
    const storageKey = import.meta.env.VITE_STORAGE_ENCRYPTION_KEY;
    if (!storageKey || storageKey.length < 32) {
      // Storage encryption key is important but not critical - warn but allow app to run
      // In production, we'll use a fallback but log a warning
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn('[Env] VITE_STORAGE_ENCRYPTION_KEY is missing or too short. Using fallback (not secure for production).');
        prodConsole.warn('[Env] Please set VITE_STORAGE_ENCRYPTION_KEY to a 32+ character string in production.');
      }).catch(() => {
        if (import.meta.env.DEV) {
          console.warn('[Env] VITE_STORAGE_ENCRYPTION_KEY is missing or too short. Using fallback (not secure for production).');
        }
      });
      // Don't add to missing - allow app to run with fallback
    }

    // Validate Supabase URL is HTTPS in production
    if (supabaseUrl && !supabaseUrl.startsWith('https://')) {
      errors.push('VITE_SUPABASE_URL must use HTTPS in production');
    }

    // Validate publishable key format (basic check)
    const publishableKey = criticalVars.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (publishableKey && !publishableKey.startsWith('eyJ')) {
      errors.push('VITE_SUPABASE_PUBLISHABLE_KEY appears to be invalid (should start with eyJ)');
    }
  }

  const valid = missing.length === 0 && errors.length === 0;

  // Fail fast in production
  if (isProduction && failFast && !valid) {
    const errorMessage = [
      'CRITICAL: Missing or invalid environment variables in production:',
      ...missing.map(v => `  - ${v}`),
      ...errors.map(e => `  - ${e}`),
      '',
      'Please configure all required environment variables before deploying to production.',
      'See docs/ENVIRONMENT_VARIABLES.md for details.',
    ].join('\n');

    // Use prodConsole for production errors
    import("@/lib/production-logger").then(({ prodConsole }) => {
      prodConsole.error(errorMessage);
    }).catch(() => {
      // Fallback to console.error if logger fails
      console.error(errorMessage);
    });

    // Show user-friendly error page - ensure it renders even if root doesn't exist yet
    // Use requestAnimationFrame to ensure DOM is ready
    requestAnimationFrame(() => {
      const root = document.getElementById('root');
      if (root) {
        // Clear any existing content
        root.innerHTML = '';

        // Create error container
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          padding: 2rem;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #f3f4f6;
          color: #1f2937;
        `;

        const contentDiv = document.createElement('div');
        contentDiv.style.cssText = `
          max-width: 600px;
          background: white;
          padding: 2rem;
          border-radius: 8px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        `;

        const h1 = document.createElement('h1');
        h1.textContent = 'Configuration Error';
        h1.style.cssText = 'color: #dc2626; margin-top: 0;';

        const p1 = document.createElement('p');
        p1.textContent = 'The application is missing required environment variables.';
        p1.style.cssText = 'margin-bottom: 1rem;';

        const errorBox = document.createElement('div');
        errorBox.style.cssText = `
          background: #fef2f2;
          border-left: 4px solid #dc2626;
          padding: 1rem;
          margin: 1rem 0;
          border-radius: 4px;
        `;

        if (missing.length > 0) {
          const missingP = document.createElement('p');
          missingP.textContent = 'Missing Variables:';
          missingP.style.cssText = 'margin: 0; font-weight: 600; margin-bottom: 0.5rem;';
          const missingUl = document.createElement('ul');
          missingUl.style.cssText = 'margin: 0; padding-left: 1.5rem;';
          missing.forEach(v => {
            const li = document.createElement('li');
            li.textContent = v;
            missingUl.appendChild(li);
          });
          errorBox.appendChild(missingP);
          errorBox.appendChild(missingUl);
        }

        if (errors.length > 0) {
          const errorsP = document.createElement('p');
          errorsP.textContent = 'Errors:';
          errorsP.style.cssText = 'margin: 0.5rem 0 0 0; font-weight: 600;';
          const errorsUl = document.createElement('ul');
          errorsUl.style.cssText = 'margin: 0; padding-left: 1.5rem;';
          errors.forEach(e => {
            const li = document.createElement('li');
            li.textContent = e;
            errorsUl.appendChild(li);
          });
          errorBox.appendChild(errorsP);
          errorBox.appendChild(errorsUl);
        }

        const p2 = document.createElement('p');
        p2.textContent = 'Please contact your system administrator or check the deployment configuration.';
        p2.style.cssText = 'margin-top: 1rem; font-size: 0.875rem; color: #6b7280;';

        contentDiv.appendChild(h1);
        contentDiv.appendChild(p1);
        contentDiv.appendChild(errorBox);
        contentDiv.appendChild(p2);
        errorDiv.appendChild(contentDiv);
        root.appendChild(errorDiv);
      } else {
        // Fallback: write directly to document body if root doesn't exist
        document.body.innerHTML = `
          <div style="padding: 2rem; font-family: sans-serif;">
            <h1 style="color: #dc2626;">Configuration Error</h1>
            <p>Missing environment variables: ${missing.join(', ')}</p>
            ${errors.length > 0 ? `<p>Errors: ${errors.join(', ')}</p>` : ''}
          </div>
        `;
      }
    });

    throw new Error(errorMessage);
  }

  return { valid, missing, errors };
}

/**
 * Validate and log environment variables (non-blocking)
 * Use this for development/preview environments
 */
export function validateCriticalEnvsSoft(): ValidationResult {
  return validateCriticalEnvs(false);
}

