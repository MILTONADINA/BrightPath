/**
 * Application Header
 * Global header with notifications, language switcher, accessibility, and profile menu.
 *
 * FR-016 / O-05-2: support impersonation is absent from release 1, so no
 * impersonation banner or exit control renders. On mount any stale
 * impersonation token from an earlier build is purged so it is never sent.
 */

import { GuardianReviewsMenuItem } from "@/components/layout/GuardianReviewsMenuItem";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import LogoutIcon from "@mui/icons-material/Logout";
import ArticleIcon from "@mui/icons-material/Article";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PersonIcon from "@mui/icons-material/Person";
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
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
import { useState, useEffect } from "react";
import { portalRouteInBuild } from "@/routes/release-profile-routes";
import { purgeImpersonationState } from "@/lib/auth/impersonation";

import { toast } from "sonner";

export function AppHeader() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // O-05-2 / FR-016: impersonation is absent. Drop leftover tokens; no banner.
  useEffect(() => {
    purgeImpersonationState();
  }, []);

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
      <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 40, width: '100%', borderBottom: 1, borderColor: 'divider', bgcolor: 'background.default', backdropFilter: 'blur(8px)' }}>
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
            {unreadCount !== undefined && unreadCount > 0 && (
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
              aria-label="Open account menu"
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
              {portalRouteInBuild("/retained-reports") && (
                <DropdownMenuItem onClick={() => { void navigate("/retained-reports"); }}>
                  <ArticleIcon sx={{ mr: 1 }} />
                  Retained reports
                </DropdownMenuItem>
              )}
              {/* J203 / BM-345: the rule lane, for a holder of the stored grant. */}
              {portalRouteInBuild("/retention-rules") && (
                <DropdownMenuItem onClick={() => { void navigate("/retention-rules"); }}>
                  <ArticleIcon sx={{ mr: 1 }} />
                  Retention rule
                </DropdownMenuItem>
              )}
              {portalRouteInBuild("/identity/guardian-reviews") && <GuardianReviewsMenuItem />}
              {/* Feature 42 FR-010.a: offered only where the build serves the page. */}
              {portalRouteInBuild("/security/mfa") && (
                <DropdownMenuItem
                  onClick={() => { void navigate("/security/mfa"); }}
                  sx={{ cursor: 'pointer', py: { sm: 1 }, touchAction: 'manipulation' }}
                >
                  <SecurityIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                  <Box component="span" sx={{ fontSize: { xs: '1.125rem', sm: '0.875rem' } }}>Security</Box>
                </DropdownMenuItem>
              )}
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
