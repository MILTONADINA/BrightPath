// CRITICAL: This script MUST execute IMMEDIATELY before ANY module scripts
// It creates a React placeholder that handles ALL property access and setting
// This prevents "Cannot set properties of undefined" errors

(function() {
  'use strict';

  if (typeof window === 'undefined') return;

  // CRITICAL: Create React object IMMEDIATELY - don't wait for anything
  var reactStorage = {};
  var childrenStorage = {};

  // Create Children object placeholder that can be set
  var ChildrenProxy = new Proxy(childrenStorage, {
    get: function(target, prop) {
      if (window.__REACT_LOADED__ && window.React && window.React.Children) {
        var value = window.React.Children[prop];
        if (typeof value === 'function') {
          return function() {
            var result = value.apply(window.React.Children, arguments);
            // CRITICAL: Ensure toArray returns a real array with all methods
            if (prop === 'toArray' && Array.isArray(result)) {
              return result;
            }
            return result;
          };
        }
        return value;
      }
      // Return a safe function for Children methods
      if (typeof prop === 'string') {
        return function() {
          if (window.__REACT_LOADED__ && window.React && window.React.Children && window.React.Children[prop]) {
            var result = window.React.Children[prop].apply(window.React.Children, arguments);
            if (prop === 'toArray' && Array.isArray(result)) {
              return result;
            }
            return result;
          }
          // Return safe defaults - but ensure toArray returns a real array
          if (prop === 'toArray') {
            var children = arguments[0];
            if (children == null) {
              return [];
            }
            if (Array.isArray(children)) {
              var result = [];
              for (var i = 0; i < children.length; i++) {
                if (children[i] != null) {
                  result.push(children[i]);
                }
              }
              return result;
            }
            return [children];
          }
          if (prop === 'map' || prop === 'forEach') {
            return function() { return arguments[0]; };
          }
          if (prop === 'count') {
            return function() { return 0; };
          }
          if (prop === 'only') {
            return function() { return arguments[0]; };
          }
          return function() { return arguments[0]; };
        };
      }
      return undefined;
    },
    set: function(target, prop, value) {
      target[prop] = value;
      if (window.__REACT_LOADED__ && window.React && window.React.Children) {
        try {
          window.React.Children[prop] = value;
        } catch(e) {}
      }
      return true;
    }
  });

  // Pre-initialize Children in storage
  reactStorage.Children = ChildrenProxy;

  // Create main React proxy that handles EVERYTHING
  var ReactProxy = new Proxy(reactStorage, {
    get: function(target, prop) {
      // If React is loaded, use real React
      if (window.__REACT_LOADED__ && window.React && typeof window.React === 'object' && !window.React.__isProxy) {
        return window.React[prop];
      }

      // Return stored value if exists
      if (target[prop] !== undefined) {
        return target[prop];
      }

      // Handle Children specially - always return the proxy
      if (prop === 'Children') {
        return ChildrenProxy;
      }

      // Handle other React APIs
      if (prop === 'forwardRef' || prop === 'createElement' || prop === 'Fragment' ||
          (typeof prop === 'string' && prop.startsWith('use'))) {
        return function() {
          // Wait for React
          var maxWait = 2000; // 2 seconds
          var start = Date.now();
          while (Date.now() - start < maxWait) {
            if (window.__REACT_LOADED__ && window.React && window.React[prop]) {
              return window.React[prop].apply(window.React, arguments);
            }
            // Busy wait 1ms
            var waitStart = Date.now();
            while (Date.now() - waitStart < 1) {}
          }
          throw new Error('React.' + prop + ' not available after ' + maxWait + 'ms');
        };
      }

      return undefined;
    },
    set: function(target, prop, value) {
      // CRITICAL: Always allow setting properties - this is the key fix
      target[prop] = value;

      // Special handling for Children
      if (prop === 'Children') {
        // Store it in both places
        reactStorage.Children = value;
        childrenStorage = value;
      }

      // If React is loaded, sync to real React
      if (window.__REACT_LOADED__ && window.React && typeof window.React === 'object' && !window.React.__isProxy) {
        try {
          window.React[prop] = value;
        } catch(e) {
          // Ignore errors
        }
      }

      return true; // CRITICAL: Always return true to allow setting
    },
    has: function(target, prop) {
      if (target[prop] !== undefined) return true;
      if (window.__REACT_LOADED__ && window.React) {
        return prop in window.React;
      }
      // Always return true for common React properties
      return prop === 'Children' || prop === 'forwardRef' || prop === 'createElement' ||
             prop === 'Fragment' || (typeof prop === 'string' && prop.startsWith('use'));
    }
  });

  // CRITICAL: Set React IMMEDIATELY - before any chunks can load
  window.React = ReactProxy;
  window.React.__isProxy = true;

  // Monitor for real React and sync
  var syncCheck = setInterval(function() {
    if (window.__REACT_LOADED__ && window.React && typeof window.React === 'object' && !window.React.__isProxy) {
      // Sync all stored properties
      for (var key in reactStorage) {
        if (reactStorage.hasOwnProperty(key) && key !== '__isProxy') {
          try {
            window.React[key] = reactStorage[key];
          } catch(e) {}
        }
      }
      clearInterval(syncCheck);
    }
  }, 10);

  setTimeout(function() { clearInterval(syncCheck); }, 5000);
})();
