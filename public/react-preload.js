// CRITICAL: This script MUST load before any vendor chunks
// It provides a React polyfill that ensures React is available globally
// even if vendor chunks try to access it before the entry chunk loads

(function() {
  'use strict';
  
  // Create a placeholder React object that will be replaced when the real React loads
  if (typeof window !== 'undefined' && !window.React) {
    // Create a proxy that will forward calls to the real React when it loads
    var ReactProxy = new Proxy({}, {
      get: function(target, prop) {
        // If React is already loaded, use it
        if (window.__REACT_LOADED__ && window.React) {
          return window.React[prop];
        }
        
        // Otherwise, return a function that will wait for React
        if (typeof prop === 'string' && (prop === 'forwardRef' || prop.startsWith('use') || prop === 'createElement' || prop === 'Fragment')) {
          return function() {
            // Wait for React to be available
            var attempts = 0;
            var maxAttempts = 100; // 1 second max wait
            
            function checkReact() {
              if (window.__REACT_LOADED__ && window.React && window.React[prop]) {
                return window.React[prop].apply(window.React, arguments);
              }
              attempts++;
              if (attempts < maxAttempts) {
                // Wait 10ms and try again
                var start = Date.now();
                while (Date.now() - start < 10) {
                  // Busy wait
                }
                return checkReact();
              }
              throw new Error('React.' + prop + ' is not available. React may not have loaded correctly.');
            }
            
            return checkReact();
          };
        }
        
        return undefined;
      }
    });
    
    // Set the proxy as React
    window.React = ReactProxy;
  }
})();

