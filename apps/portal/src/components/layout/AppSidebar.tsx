/**
 * Server-Driven Application Sidebar
 * Renders navigation based ONLY on user capabilities
 * STRICT: No hardcoded items; everything from useRoleNavigation
 */

import Box from "@mui/material/Box";
import { onActivate } from "@/lib/a11y/activate";
import { Link, useLocation } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import MenuIcon from "@mui/icons-material/Menu";
import SchoolIcon from "@mui/icons-material/School";
import SecurityIcon from "@mui/icons-material/Security";
import { useRoleNavigation } from "@/hooks/useRoleNavigation";
import { useReleaseAdmission } from "@/hooks/useReleaseAdmission";
import { RELEASE_EMPTY_NAVIGATION } from "@/lib/release/release-copy";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
// Tooltips temporarily disabled - using title attribute for accessibility
import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/useMobile";

export function AppSidebar() {
  const location = useLocation();
  const { navigationItems, primaryRole } = useRoleNavigation();
  // INV-AUTHZ-034: when the release (not role assignment) empties the
  // navigation, say so; `undefined` when profile-driven navigation is off.
  const release = useReleaseAdmission();
  const releaseNote = release.active ? RELEASE_EMPTY_NAVIGATION[release.status] : undefined;
  const [open, setOpen] = useState(false);

  const isMobile = useIsMobile();

  // Debug logging for empty navigation
  if (navigationItems.length === 0) {
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.warn(
          release.active
            ? "[AppSidebar] No navigation items available under the active release."
            : "[AppSidebar] No navigation items available. User may not have roles assigned.",
          {
            primaryRole,
            pathname: location.pathname,
            ...(release.active ? { releaseStatus: release.status } : {}),
          }
        );
      })
      .catch(() => {});
  }

  // Mobile: Full sidebar in sheet
  const MobileNavContent = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 3, py: 2, borderBottom: 1, borderColor: 'divider' }}>
        <SchoolIcon sx={{ height: 24, width: 24, color: 'primary.main', flexShrink: 0 }} />
        <Box component="span" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>BrightPath</Box>
      </Box>

      {primaryRole && (
        <Box sx={{ px: 3, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          <Box sx={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'text.secondary', fontWeight: 500 }}>
            {primaryRole.replace(/_/g, " ")}
          </Box>
        </Box>
      )}

      <ScrollArea sx={{ flex: 1, px: 1.5, py: 2 }}>
        <Box component="nav" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {navigationItems.length === 0 ? (
            <Box sx={{ px: 1.5, py: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
              <Box component="p" sx={{ mb: 1 }}>{releaseNote?.title ?? 'Navigation not available.'}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem' }}>
                {releaseNote?.body ??
                  'Please contact your administrator to assign roles and permissions.'}
              </Box>
            </Box>
          ) : (
            navigationItems.map((item) => {
              const isActive =
                location.pathname === item.href ||
                location.pathname.startsWith(item.href + "/");

              return (
                <Box
                  component={Link}
                  key={item.href}
                  to={item.href}
                  onClick={() => setOpen(false)}
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 1.5, p: '10px 12px',
                    borderRadius: 2, fontSize: '0.875rem', fontWeight: 500,
                    transition: 'background-color 150ms, color 150ms', textDecoration: 'none',
                    bgcolor: isActive ? 'primary.main' : 'transparent',
                    color: isActive ? 'primary.contrastText' : 'text.secondary',
                    boxShadow: isActive ? 1 : undefined,
                    '&:hover': { bgcolor: isActive ? 'primary.main' : 'action.hover' },
                  }} role="button" tabIndex={0} onKeyDown={onActivate(() => { setOpen(false) })}>
                  <item.icon sx={{ height: 20, width: 20, flexShrink: 0 }} />
                  <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</Box>
                  {item.badge && (
                    <Box component="span" sx={{ ml: 'auto', bgcolor: 'primary.light', color: 'primary.main', fontSize: '0.75rem', px: 1, py: 0.25, borderRadius: '9999px', flexShrink: 0, fontWeight: 600 }}>
                      {item.badge}
                    </Box>
                  )}
                </Box>
              );
            })
          )}
        </Box>
      </ScrollArea>
    </Box>
  );
  // Desktop: Icon-only sidebar with title attributes for accessibility
  const DesktopNavContent = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Logo */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2, borderBottom: 1, borderColor: 'divider' }}>
        <SchoolIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
      </Box>

      {/* Navigation Items */}
      <ScrollArea sx={{ flex: 1, py: 2 }}>
        <Box component="nav" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, px: 1 }}>
          {navigationItems.length === 0 ? (
            <Box sx={{ px: 1, py: 2, textAlign: 'center' }}>
              <SecurityIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1, color: 'text.secondary' }} />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {releaseNote?.short ?? 'Contact your administrator'}
              </Box>
            </Box>
          ) : (
            navigationItems.map((item) => {
              const isActive =
                location.pathname === item.href ||
                location.pathname.startsWith(item.href + "/");

              return (
                <Box
                  component={Link}
                  key={item.href}
                  to={item.href}
                  aria-label={item.label}
                  title={item.label}
                  sx={{
                    position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 48, height: 48, borderRadius: 2, transition: 'all 200ms', textDecoration: 'none',
                    bgcolor: isActive ? 'primary.main' : 'transparent',
                    color: isActive ? 'primary.contrastText' : 'text.secondary',
                    boxShadow: isActive ? 3 : undefined,
                    '&:hover': { bgcolor: isActive ? 'primary.main' : 'action.hover' },
                  }}
                >
                  <item.icon sx={{ height: 20, width: 20 }} aria-hidden="true" />
                  {item.badge && (
                    <Box
                      component="span"
                      sx={{ position: 'absolute', top: -4, right: -4, display: 'flex', alignItems: 'center', justifyContent: 'center', height: 20, width: 20, fontSize: '10px', fontWeight: 700, bgcolor: 'error.main', color: 'error.contrastText', borderRadius: '50%' }}
                      aria-label={`${item.badge} notifications`}
                    >
                      {item.badge}
                    </Box>
                  )}
                </Box>
              );
            })
          )}
        </Box>
      </ScrollArea>
    </Box>
  );

  return (
    <>
      {/* Mobile: Hamburger menu button */}
      {isMobile && (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild sx={{ position: 'fixed', top: 16, left: 16, zIndex: 50 }}>
            <Button
              variant="outline"
              size="icon"
               sx={{ height: 44, width: 44, boxShadow: 3 }}
              aria-label={open ? "Close sidebar" : "Open sidebar"}
            >
              {open ? (
                <CloseIcon sx={{ height: 20, width: 20 }} aria-hidden="true" />
              ) : (
                <MenuIcon sx={{ height: 20, width: 20 }} aria-hidden="true" />
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" sx={{ p: 0, width: '280px', maxWidth: '85vw' }}>
            <MobileNavContent />
          </SheetContent>
        </Sheet>
      )}

      {/* Desktop: Icon-only sidebar */}
      {!isMobile && (
        <Box component="aside" sx={{ display: { xs: 'none', lg: 'flex' }, width: 64, borderRight: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
          <DesktopNavContent />
        </Box>
      )}
    </>
  );
}
