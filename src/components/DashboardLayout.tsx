import { ReactNode, useState } from "react";
import { Bell, Settings, GraduationCap } from "lucide-react";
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { LanguageSelector } from "./localization/LanguageSelector";
import { AccessibilityMenu } from "./accessibility/AccessibilityMenu";
import { OfflineIndicator } from "./pwa/OfflineIndicator";
import { PWAInstallPrompt } from "./pwa/PWAInstallPrompt";
import { FloatingMenu } from "./FloatingMenu";
import { IconSidebar } from "./IconSidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { BottomNav } from "@/components/mobile/BottomNav";
import { PanelLeftOpen, PanelLeftClose } from "lucide-react";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const { profile } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  // Count unread notifications
  const { data: unreadCount } = useQuery({
    queryKey: ["unread-notifications", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;

      const { count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("recipient_id", profile.id)
        .eq("status", "pending");

      if (error) return 0;
      return count || 0;
    },
    enabled: !!profile?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  return (
    <div className="flex min-h-screen w-full overflow-hidden">
      {/* Desktop Icon Sidebar */}
      {!isMobile && <IconSidebar isExpanded={sidebarExpanded} setIsExpanded={setSidebarExpanded} />}
      
      <div className={`flex flex-1 flex-col w-full min-w-0 transition-all duration-300 ${!isMobile ? (sidebarExpanded ? 'ml-56' : 'ml-16') : ''}`}>
          {/* Header - Full width glass effect */}
          <header className="fixed top-0 inset-x-0 z-50 flex h-14 sm:h-16 items-center justify-between border-b bg-background/80 backdrop-blur-sm px-3 sm:px-4 md:px-6 gap-3 w-full">
            <div className="flex items-center gap-3">
              {/* Desktop: Sidebar Toggle */}
              {!isMobile && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarExpanded(!sidebarExpanded)}
                  className="h-9 w-9 sm:h-10 sm:w-10 hover-scale-sm -ml-2"
                  aria-label={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
                >
                  {sidebarExpanded ? (
                    <PanelLeftClose className="h-5 w-5" />
                  ) : (
                    <PanelLeftOpen className="h-5 w-5" />
                  )}
                </Button>
              )}
              
              {/* Mobile: FloatingMenu */}
              {isMobile && <FloatingMenu />}
              
              <div className="flex items-center gap-2 sm:gap-3 hover-scale-sm cursor-pointer" onClick={() => navigate("/dashboard")}>
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-md bg-foreground shrink-0 transition-all duration-200">
                  <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5 text-background" />
                </div>
                <div className="hidden sm:block">
                  <span className="text-sm sm:text-base font-semibold">SchoolHub</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2 sm:gap-3">
              <OfflineIndicator />
              <LanguageSelector />
              <AccessibilityMenu />
              <Button 
                variant="ghost" 
                size="icon" 
                className="relative h-9 w-9 sm:h-10 sm:w-10 touch-manipulation btn-interactive"
                onClick={() => setNotificationsOpen(true)}
              >
                <Bell className="h-4 w-4 sm:h-5 sm:w-5 icon-pulse" />
                {unreadCount && unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground animate-bounce-subtle">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-9 w-9 sm:h-10 sm:w-10 touch-manipulation btn-interactive"
                asChild
              >
                <NavLink to="/settings" aria-label="Settings">
                  <Settings className="h-4 w-4 sm:h-5 sm:w-5 icon-pulse" />
                </NavLink>
              </Button>
            </div>
          </header>

          {/* Main Content - Full width */}
          <main className="flex-1 overflow-y-auto overflow-x-hidden bg-muted/30 pt-[calc(3.5rem+0.75rem)] sm:pt-[calc(4rem+1rem)] md:pt-[calc(4rem+1.25rem)] lg:pt-[calc(4rem+1.5rem)] px-3 sm:px-4 md:px-5 lg:px-6 pb-3 sm:pb-4 md:pb-5 lg:pb-6 w-full">
            <div className="mx-auto w-full space-y-4 sm:space-y-5 md:space-y-6 max-w-[calc(100vw-4rem)] sm:max-w-[calc(100vw-5rem)] md:max-w-[calc(100vw-8rem)]">
              {children}
            </div>
          </main>

          {/* Notifications Sheet */}
          <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
            <SheetContent className="w-full sm:w-[400px] sm:max-w-[90vw]">
              <SheetHeader>
                <SheetTitle className="text-lg sm:text-xl">Notifications</SheetTitle>
                <SheetDescription className="text-sm">
                  Stay updated with your latest messages and communications
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6">
                <NotificationsPanel />
              </div>
            </SheetContent>
          </Sheet>
          <PWAInstallPrompt />
        </div>
        
      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
