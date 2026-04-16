/**
 * Render a user-facing configuration error page when critical env vars
 * are missing in production. Uses safe DOM manipulation (no innerHTML
 * injection) to prevent XSS.
 */
export function renderConfigErrorPage(missing: string[], errors: string[]): void {
  requestAnimationFrame(() => {
    const root = document.getElementById('root');
    if (!root) return;

    const container = document.createElement('div');
    container.style.cssText = 'display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f3f4f6; color: #1f2937;';

    const card = document.createElement('div');
    card.style.cssText = 'max-width: 600px; background: white; padding: 2rem; border-radius: 8px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);';

    const title = document.createElement('h1');
    title.style.cssText = 'color: #dc2626; margin-top: 0;';
    title.textContent = 'Configuration Error';

    const description = document.createElement('p');
    description.textContent = 'The application is missing required environment variables.';

    const errorBox = document.createElement('div');
    errorBox.style.cssText = 'background: #fef2f2; border-left: 4px solid #dc2626; padding: 1rem; margin: 1rem 0; border-radius: 4px;';

    if (missing.length > 0) {
      const missingTitle = document.createElement('p');
      missingTitle.style.cssText = 'margin: 0; font-weight: 600; margin-bottom: 0.5rem;';
      missingTitle.textContent = 'Missing Variables:';
      errorBox.appendChild(missingTitle);

      const missingList = document.createElement('ul');
      missingList.style.cssText = 'margin: 0; padding-left: 1.5rem;';
      missing.forEach(varName => {
        const li = document.createElement('li');
        li.textContent = varName; // Safe - no HTML injection
        missingList.appendChild(li);
      });
      errorBox.appendChild(missingList);
    }

    if (errors.length > 0) {
      const errorsTitle = document.createElement('p');
      errorsTitle.style.cssText = 'margin: 0.5rem 0 0 0; font-weight: 600;';
      errorsTitle.textContent = 'Errors:';
      errorBox.appendChild(errorsTitle);

      const errorsList = document.createElement('ul');
      errorsList.style.cssText = 'margin: 0; padding-left: 1.5rem;';
      errors.forEach(error => {
        const li = document.createElement('li');
        li.textContent = error; // Safe - no HTML injection
        errorsList.appendChild(li);
      });
      errorBox.appendChild(errorsList);
    }

    const footer = document.createElement('p');
    footer.style.cssText = 'margin-top: 1rem; font-size: 0.875rem; color: #6b7280;';
    footer.textContent = 'Please contact your system administrator or check the deployment configuration.';

    card.appendChild(title);
    card.appendChild(description);
    card.appendChild(errorBox);
    card.appendChild(footer);
    container.appendChild(card);

    root.innerHTML = ''; // Clear existing content safely
    root.appendChild(container);
  });
}
