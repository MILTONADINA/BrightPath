import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./lib/sentry"; // Initialize error tracking

// CRITICAL: Handle Service Worker BEFORE React renders to prevent blank screens
if ("serviceWorker" in navigator) {
  const host = window.location.hostname;
  const isPreview = /lovable/i.test(host) || host.endsWith('.lovableproject.com') || host === 'localhost';
  
  // Emergency kill switch: ?sw=off or localStorage 'sw:disable' = '1'
  const params = new URLSearchParams(window.location.search);
  const swParam = params.get('sw');
  if (swParam === 'off') {
    localStorage.setItem('sw:disable', '1');
  } else if (swParam === 'on') {
    localStorage.removeItem('sw:disable');
  }
  const killSwitch = localStorage.getItem('sw:disable') === '1';
  
  if (isPreview || killSwitch) {
    // Unregister service workers and clear caches IMMEDIATELY
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    });
    
    caches.keys().then((cacheNames) => {
      cacheNames.forEach((cacheName) => caches.delete(cacheName));
    });

    // Force reload once to get fresh content
    const alreadyReloaded = sessionStorage.getItem('sw_cleared');
    if (!alreadyReloaded) {
      sessionStorage.setItem('sw_cleared', '1');
      setTimeout(() => window.location.replace(window.location.pathname), 100);
    }
  }
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
