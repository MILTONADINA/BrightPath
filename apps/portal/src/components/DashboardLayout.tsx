import { KeyboardEvent, ReactNode, useState } from "react";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import MenuIcon from "@mui/icons-material/Menu";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { useQuery } from "@tanstack/react-query";
import { fetchUnreadCount } from "@/lib/api/notifications";
import { useAuth } from "@/contexts/AuthContext";
import { LanguageSelector } from "./localization/LanguageSelector";
import { AccessibilityMenu } from "./accessibility/AccessibilityMenu";
import { OfflineIndicator } from "./pwa/OfflineIndicator";
import { PWAInstallPrompt } from "./pwa/PWAInstallPrompt";
import { FloatingMenu } from "./FloatingMenu";
import { IconSidebar } from "./IconSidebar";
import { useIsMobile } from "@/hooks/useMobile";
import { BottomNav } from "@/components/mobile/BottomNav";
import { SkipToContent } from "@/components/accessibility/SkipToContent";
import { useColorModeSafe } from "@/contexts/ColorModeContext";

// Aliases for sidebar toggle icons
const PanelLeftClose = MenuOpenIcon;
const PanelLeftOpen = MenuIcon;

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const { profile } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const colorMode = useColorModeSafe();

  // Count unread notifications
  const { data: unreadCount } = useQuery({
    queryKey: ["unread-notifications", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;
      return fetchUnreadCount();
    },
    enabled: !!profile?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', width: '100%', overflow: 'hidden' }}>
      <SkipToContent />
      {/* Desktop Icon Sidebar */}
      {!isMobile && <IconSidebar isExpanded={sidebarExpanded} setIsExpanded={setSidebarExpanded} />}

      <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', width: '100%', minWidth: 0, transition: 'margin-left 300ms', ml: !isMobile ? (sidebarExpanded ? '15rem' : '3.5rem') : 0 }}>
          {/* Header - Full width glass effect */}
          <Box component="header" sx={{ backdropFilter: 'blur(8px)', bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider', position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50, display: 'flex', height: { xs: 56, sm: 64 }, alignItems: 'center', justifyContent: 'space-between', px: { xs: 2, sm: 2.5 }, gap: { xs: 1.5, sm: 2 }, width: '100%' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {/* Desktop: Sidebar Toggle */}
              {!isMobile && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarExpanded(!sidebarExpanded)}
                  sx={{ height: { xs: '48px', sm: 40 }, width: { xs: '48px', sm: 40 }, ml: -2 }}
                  aria-label={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
                >
                  {sidebarExpanded ? (
                    <PanelLeftClose sx={{ height: { xs: '24px', sm: 20 }, width: { xs: '24px', sm: 20 } }} />
                  ) : (
                    <PanelLeftOpen sx={{ height: { xs: '24px', sm: 20 }, width: { xs: '24px', sm: 20 } }} />
                  )}
                </Button>
              )}

              {/* Mobile: FloatingMenu */}
              {isMobile && <FloatingMenu />}

              <Box
                component="button"
                onClick={() => { void navigate("/dashboard"); /* void: router navigation does not reject unhandled */ }}
                onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => { if (e.key === "Enter") { void navigate("/dashboard"); /* void: router navigation does not reject unhandled */ } }}
                role="button"
                tabIndex={0}
                aria-label="Go to dashboard"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  cursor: 'pointer',
                  background: 'none',
                  border: 'none',
                  p: 0,
                  transition: 'transform 150ms',
                  '&:hover': { transform: 'scale(1.02)' },
                  '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', borderRadius: '4px' },
                }}
              >
                <Box sx={{ display: 'flex', height: { xs: '40px', sm: '32px' }, width: { xs: '40px', sm: '32px' }, alignItems: 'center', justifyContent: 'center', borderRadius: '6px', flexShrink: 0, transition: 'all 200ms', bgcolor: 'text.primary' }}>
                  <SchoolIcon sx={{ height: { xs: '24px', sm: '20px' }, width: { xs: '24px', sm: '20px' }, color: 'background.paper' }} />
                </Box>
                <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                  <Box component="span" sx={{ fontSize: { xs: '1.125rem', sm: '1rem' }, fontWeight: 700 }}>BrightPath</Box>
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <OfflineIndicator />
              <LanguageSelector />
              {/* Dark Mode Toggle */}
              {colorMode && (
                <Button
                  variant="ghost"
                  size="icon"
                  sx={{ height: { xs: '48px', sm: 40 }, width: { xs: '48px', sm: 40 } }}
                  onClick={colorMode.toggleColorMode}
                  aria-label={colorMode.isDark ? "Switch to light mode" : "Switch to dark mode"}
                >
                  {colorMode.isDark ? (
                    <LightModeIcon sx={{ height: { xs: '24px', sm: 20 }, width: { xs: '24px', sm: 20 } }} />
                  ) : (
                    <DarkModeIcon sx={{ height: { xs: '24px', sm: 20 }, width: { xs: '24px', sm: 20 } }} />
                  )}
                </Button>
              )}
              <AccessibilityMenu />
              <Button
                variant="ghost"
                size="icon"
                sx={{ position: 'relative', height: { xs: '48px', sm: 40 }, width: { xs: '48px', sm: 40 } }}
                onClick={() => setNotificationsOpen(true)}
                aria-label={unreadCount && unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
              >
                <NotificationsIcon sx={{ height: { xs: '24px', sm: 20 }, width: { xs: '24px', sm: 20 } }} aria-hidden="true" />
                {unreadCount && unreadCount > 0 && (
                  <Box component="span" sx={{ bgcolor: 'error.main', color: 'error.contrastText', position: 'absolute', right: -0.5, top: -0.5, display: 'flex', height: '24px', width: '24px', alignItems: 'center', justifyContent: 'center', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700 }} aria-hidden="true">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </Box>
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                sx={{ height: { xs: '48px', sm: 40 }, width: { xs: '48px', sm: 40 } }}
                asChild
              >
                <NavLink to="/settings" aria-label="Settings">
                  <SettingsIcon sx={{ height: { xs: '24px', sm: 20 }, width: { xs: '24px', sm: 20 } }} />
                </NavLink>
              </Button>
            </Box>
          </Box>

          {/* Main Content - Full width */}
          <Box component="main" id="main-content" tabIndex={-1} sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', bgcolor: 'action.hover', pt: { xs: 'calc(56px + 16px)', sm: 'calc(64px + 20px)', lg: 'calc(64px + 24px)' }, px: { xs: 2, sm: 2.5, lg: 3 }, pb: { xs: 2, sm: 2.5, lg: 3 }, width: '100%' }}>
            <Box sx={{ mx: 'auto', width: '100%', display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 }, maxWidth: { xs: 'calc(100vw - 5rem)', md: 'calc(100vw - 8rem)' } }}>
              {children}
            </Box>

            {/* Copyright Footer */}
            <Box
              component="footer"
              sx={{
                py: 2,
                textAlign: 'center',
                color: 'text.secondary',
                typography: 'body2',
              }}
            >
              © {new Date().getFullYear()} BrightPath. All rights reserved.
            </Box>
          </Box>

          {/* Notifications Sheet */}
          <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
            <SheetContent sx={{ width: { sm: '400px' }, maxWidth: { sm: '90vw' } }}>
              <SheetHeader>
                <SheetTitle sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' } }}>Notifications</SheetTitle>
                <SheetDescription sx={{ fontSize: { xs: '0.875rem', sm: '1rem' } }}>
                  Stay updated with your latest messages and communications
                </SheetDescription>
              </SheetHeader>
              <Box sx={{ mt: { xs: 3, sm: 4 } }}>
                <NotificationsPanel />
              </Box>
            </SheetContent>
          </Sheet>
          <PWAInstallPrompt />
        </Box>

      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </Box>
  );
}
