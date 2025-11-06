// CRITICAL: This script MUST load before any vendor chunks
// It provides a React polyfill that ensures React is available globally
// even if vendor chunks try to access it before the entry chunk loads

(function() {
  'use strict';

  // Create a placeholder React object that will be replaced when the real React loads
  if (typeof window !== 'undefined' && !window.React) {
    // Create a storage object to hold properties that are set before React loads
    var reactStorage = {};
    
    // Create a proxy that handles both get and set operations
    var ReactProxy = new Proxy(reactStorage, {
      get: function(target, prop) {
        // If React is already loaded, use it
        if (window.__REACT_LOADED__ && window.React) {
          return window.React[prop];
        }

        // If we have a stored value, return it
        if (target[prop] !== undefined) {
          return target[prop];
        }

        // Handle Children property specially - it's an object, not a function
        if (prop === 'Children') {
          // Return a proxy for Children that will forward to real React.Children when available
          if (!target._childrenProxy) {
            target._childrenProxy = new Proxy({}, {
              get: function(childrenTarget, childrenProp) {
                if (window.__REACT_LOADED__ && window.React && window.React.Children) {
                  return window.React.Children[childrenProp];
                }
                // Return a no-op function for Children methods
                return function() { return arguments[0]; };
              }
            });
          }
          return target._childrenProxy;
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
      },
      set: function(target, prop, value) {
        // CRITICAL: Handle setting properties like React.Children
        // Store the value in our storage object
        target[prop] = value;
        
        // If React is already loaded, also set it on the real React object
        if (window.__REACT_LOADED__ && window.React) {
          try {
            window.React[prop] = value;
          } catch (e) {
            // Ignore errors if React doesn't allow setting this property
          }
        }
        
        return true; // Indicate success
      },
      has: function(target, prop) {
        // Check if property exists in storage or in real React
        if (target[prop] !== undefined) {
          return true;
        }
        if (window.__REACT_LOADED__ && window.React) {
          return prop in window.React;
        }
        return false;
      }
    });

    // Set the proxy as React
    window.React = ReactProxy;
    
    // When React loads, sync stored properties to the real React object
    var syncInterval = setInterval(function() {
      if (window.__REACT_LOADED__ && window.React && typeof window.React === 'object' && !window.React.__isProxy) {
        // Sync all stored properties to real React
        for (var key in reactStorage) {
          if (reactStorage.hasOwnProperty(key)) {
            try {
              window.React[key] = reactStorage[key];
            } catch (e) {
              // Ignore errors
            }
          }
        }
        clearInterval(syncInterval);
      }
    }, 10);
    
    // Stop syncing after 5 seconds
    setTimeout(function() {
      clearInterval(syncInterval);
    }, 5000);
  }
})();

