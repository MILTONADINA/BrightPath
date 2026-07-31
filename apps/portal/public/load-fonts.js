window.addEventListener(
  'load',
  () => {
    const stylesheet = document.getElementById('bp-font-stylesheet');
    if (stylesheet instanceof HTMLLinkElement) stylesheet.media = 'all';
  },
  { once: true }
);
