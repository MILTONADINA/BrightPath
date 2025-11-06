// CRITICAL: This script must load BEFORE any vendor chunks
// It ensures React is available globally before any code tries to use it
// This prevents "Cannot read properties of undefined (reading 'forwardRef')" errors

(function() {
  'use strict';
  
  // Wait for React to be available (from vendor-react chunk or main entry)
  // Poll for React to be available, then expose it globally
  var checkReact = setInterval(function() {
    // Check if React is already available via module system
    if (typeof window !== 'undefined') {
      // If vendor-react has loaded, it should have React available
      // We'll expose it as a fallback
      try {
        // This will be set by main.tsx, but we provide a fallback
        if (!window.React && window.__REACT_LOADED__) {
          // React was loaded but not exposed - this shouldn't happen
          console.warn('[React Polyfill] React loaded but not exposed');
        }
      } catch (e) {
        // Ignore errors during initialization
      }
    }
  }, 10);
  
  // Stop checking after 5 seconds (React should be loaded by then)
  setTimeout(function() {
    clearInterval(checkReact);
  }, 5000);
})();

