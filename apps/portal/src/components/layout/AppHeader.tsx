/**
 * Application Header
 * Global header with notifications, language switcher, accessibility, and profile menu
 * Includes impersonation banner for platform admins
 */

import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import CloseIcon from "@mui/icons-material/Close";
import LogoutIcon from "@mui/icons-material/Logout";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PersonIcon from "@mui/icons-material/Person";
import SettingsIcon from "@mui/icons-material/Settings";
import WarningIcon from "@mui/icons-material/Warning";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LanguageSelector } from "@/components/localization/LanguageSelector";
import { AccessibilityMenu } from "@/components/accessibility/AccessibilityMenu";
import { OfflineIndicator } from "@/components/pwa/OfflineIndicator";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { useQuery } from "@tanstack/react-query";
import { fetchUnreadCount } from "@/lib/api/notifications";
import { useState, useEffect, useCallback } from "react";
import {
  isImpersonating,
  getImpersonationSessionId,
  endImpersonation,
} from "@/lib/auth/impersonation";

import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

export function AppHeader() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [impersonationActive, setImpersonationActive] = useState(false);
  const [impersonationTarget, setImpersonationTarget] = useState<string | null>(
    null
  );
  const [exitingImpersonation, setExitingImpersonation] = useState(false);

  // Check impersonation status on mount and periodically
  useEffect(() => {
    const checkImpersonation = () => {
      const isActive = isImpersonating();
      setImpersonationActive(isActive);
      if (isActive) {
        // Get target user info from session storage
        const targetName = sessionStorage.getItem("impersonation_target_name");
        setImpersonationTarget(targetName || "Unknown User");
      }
    };

    checkImpersonation();
    // Check every second in case impersonation state changes
    const interval = setInterval(checkImpersonation, 1000);
    return () => clearInterval(interval);
  }, []);

  // Handle exiting impersonation
  const handleExitImpersonation = useCallback(async () => {
    const sessionId = getImpersonationSessionId();
    if (!sessionId) return;

    setExitingImpersonation(true);
    try {
      await endImpersonation(sessionId);
      setImpersonationActive(false);
      setImpersonationTarget(null);
      toast.success("Exited impersonation mode");
      // Redirect to platform admin dashboard
      void navigate("/platform-admin/dashboard"); // void: navigate does not reject
      // Force page reload to restore admin context
      window.location.reload();
    } catch (error) {
      toast.error("Failed to exit impersonation");
      prodConsole.error("Exit impersonation error:", error);
    } finally {
      setExitingImpersonation(false);
    }
  }, [navigate]);

  const handleSignOut = async () => {
    try {
      await signOut();
      void navigate("/auth"); // void: navigate does not reject
    } catch {
      toast.error("Failed to sign out");
    }
  };

  const initials =
    profile?.full_name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase() || "U";

  // Count unread notifications
  const {
    data: unreadCount,
    isError: unreadCountError,
    refetch: refetchUnreadCount,
  } = useQuery({
    queryKey: ["unread-notifications", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;
      return fetchUnreadCount();
    },
    enabled: !!profile?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  return (
    <>
      {/* Impersonation Warning Banner */}
      {impersonationActive && (
        <Box sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50, bgcolor: 'warning.main', color: 'warning.contrastText', px: 2, py: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: '80rem', mx: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              <Box component="span" sx={{ fontWeight: 500, fontSize: { xs: '0.875rem', sm: '1rem' } }}>
                Impersonating: <Box component="strong">{impersonationTarget || profile?.full_name}</Box>
              </Box>
              <Box component="span" sx={{ color: 'warning.dark', fontSize: { xs: '0.75rem', sm: '0.875rem' }, display: { xs: 'none', sm: 'inline' } }}>
                • All actions are logged
              </Box>
            </Box>
            <Button
              variant="outline"
              size="sm"
              onClick={() => { void handleExitImpersonation(); }}
              disabled={exitingImpersonation}
              sx={{ color: 'warning.dark', bgcolor: 'warning.light', borderColor: 'warning.dark', '&:hover': { bgcolor: 'warning.200' } }}
            >
              {exitingImpersonation ? (
                "Exiting..."
              ) : (
                <>
                  <CloseIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                  Exit Impersonation
                </>
              )}
            </Button>
          </Box>
        </Box>
      )}

      <Box component="header" sx={{ position: 'sticky', top: impersonationActive ? 40 : 0, zIndex: 40, width: '100%', borderBottom: 1, borderColor: 'divider', bgcolor: 'background.default', backdropFilter: 'blur(8px)' }}>
        <Box sx={{ display: 'flex', height: { xs: 80, sm: 64 }, alignItems: 'center', justifyContent: 'space-between', px: { xs: 2.5, sm: 2, lg: 3 } }}>
          {/* Left side - spacing for mobile menu */}
          <Box sx={{ display: { xs: 'flex', lg: 'none' }, alignItems: 'center', gap: { xs: 2.5, sm: 2 } }}>
            <Box sx={{ width: { xs: 56, sm: 48 } }} /> {/* Spacer for mobile menu button */}
          </Box>

        {/* Right side - Actions */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, ml: 'auto' }}>
          <OfflineIndicator />
          <LanguageSelector />
          <AccessibilityMenu />

          {/* Notifications */}
          <Button
            variant="ghost"
            size="icon"
            aria-label={
              unreadCountError && unreadCount === undefined
                ? "Notification count unavailable; open notifications and retry"
                : "Open notifications"
            }
            sx={{ position: 'relative', height: { sm: 40 }, width: { sm: 40 }, touchAction: 'manipulation' }}
            onClick={() => {
              setNotificationsOpen(true);
              if (unreadCountError) void refetchUnreadCount();
            }}
          >
            <NotificationsIcon sx={{ height: { sm: 20 }, width: { sm: 20 } }} />
            {unreadCount && unreadCount > 0 && (
              <Box component="span" sx={{ position: 'absolute', right: -4, top: -4, display: 'flex', height: { xs: 28, sm: 20 }, width: { xs: 28, sm: 20 }, alignItems: 'center', justifyContent: 'center', borderRadius: '50%', bgcolor: 'error.main', fontSize: { xs: '0.75rem', sm: '10px' }, fontWeight: 700, color: 'error.contrastText' }}>
                {unreadCount > 9 ? "9+" : unreadCount}
              </Box>
            )}
            {unreadCountError && unreadCount === undefined && (
              <Box
                component="span"
                role="status"
                title="Notification count unavailable — select to retry"
                sx={{ position: 'absolute', right: -4, top: -4, display: 'flex', height: 20, width: 20, alignItems: 'center', justifyContent: 'center', borderRadius: '50%', bgcolor: 'warning.main', fontSize: '0.75rem', fontWeight: 700, color: 'warning.contrastText' }}
              >
                !
              </Box>
            )}
            <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>Notifications</Box>
          </Button>

          {/* Profile Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger
              sx={{ position: 'relative', height: { sm: 40 }, width: { sm: 40 }, borderRadius: '50%', p: 0, border: 'none', touchAction: 'manipulation', bgcolor: 'transparent' }}
            >
              <Avatar sx={{ height: { sm: 40 }, width: { sm: 40 } }}>
                <AvatarImage src={profile?.avatar_url || undefined} />
                <AvatarFallback sx={{ fontSize: { sm: '0.875rem' } }}>
                  {initials}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sx={{ width: { sm: 256 }, zIndex: 50, p: { sm: 0.5 } }}
            >
              <DropdownMenuLabel sx={{ py: { sm: 1 } }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1, sm: 0.5 } }}>
                  <Box component="p" sx={{ fontSize: { xs: '1.125rem', sm: '0.875rem' }, fontWeight: 500, lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {profile?.full_name || "User"}
                  </Box>
                  <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.75rem' }, lineHeight: 1, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {profile?.email}
                  </Box>
                </Box>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => { void navigate("/settings"); }}
                sx={{ cursor: 'pointer', py: { sm: 1 }, touchAction: 'manipulation' }}
              >
                <PersonIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                <Box component="span" sx={{ fontSize: { xs: '1.125rem', sm: '0.875rem' } }}>My Profile</Box>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => { void navigate("/settings"); }}
                sx={{ cursor: 'pointer', py: { sm: 1 }, touchAction: 'manipulation' }}
              >
                <SettingsIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                <Box component="span" sx={{ fontSize: { xs: '1.125rem', sm: '0.875rem' } }}>Settings</Box>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => { void handleSignOut(); }}
                sx={{ cursor: 'pointer', color: 'error.main', py: { sm: 1 }, touchAction: 'manipulation' }}
              >
                <LogoutIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                <Box component="span" sx={{ fontSize: { xs: '1.125rem', sm: '0.875rem' } }}>Sign Out</Box>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Box>
      </Box>

      {/* Notifications Sheet */}
      <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <SheetContent sx={{ width: { sm: '400px' }, maxWidth: { sm: '90vw' } }}>
          <SheetHeader>
            <SheetTitle sx={{ fontSize: { sm: '1.25rem' } }}>
              Notifications
            </SheetTitle>
            <SheetDescription sx={{ fontSize: { sm: '0.875rem' } }}>
              Stay updated with your latest messages and communications
            </SheetDescription>
          </SheetHeader>
          <Box sx={{ mt: { xs: 4, sm: 3 } }}>
            <NotificationsPanel />
          </Box>
        </SheetContent>
      </Sheet>
    </Box>
    </>
  );
}
