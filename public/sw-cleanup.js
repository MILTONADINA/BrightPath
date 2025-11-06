// Service worker cleanup script
// This file is loaded before React to unregister service workers on Vercel/preview environments
(function(){
  try {
    var host = location.hostname;
    var isVercel = host.endsWith('.vercel.app') || host.includes('vercel');
    var isPreview = /lovable/i.test(host) || host.endsWith('.lovableproject.com') || host === 'localhost';
    if ('serviceWorker' in navigator && (isVercel || isPreview)) {
      navigator.serviceWorker.getRegistrations().then(function(regs){ 
        regs.forEach(function(r){ r.unregister(); }); 
      });
      if (window.caches) { 
        caches.keys().then(function(keys){ 
          keys.forEach(function(k){ caches.delete(k); }); 
        }); 
      }
    }
  } catch(e) {
    // Silently fail - this is a cleanup script
  }
})();

