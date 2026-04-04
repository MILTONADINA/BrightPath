/**
 * PWA Installation Hook — DISABLED
 *
 * BrightPath now ships native Flutter apps. The web portal should not
 * prompt users to "install" it as a PWA. This hook returns inert values
 * so any remaining callers continue to compile without errors.
 */

export function usePWAInstall() {
  return {
    isInstalled: false,
    isInstallable: false,
    promptInstall: async () => {},
    canInstall: false,
    installError: null as string | null,
  };
}
