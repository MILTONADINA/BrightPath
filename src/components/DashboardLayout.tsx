import { ReactNode, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Bell, Settings, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NavLink } from "react-router-dom";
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

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { profile } = useAuth();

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
    <SidebarProvider defaultOpen={false}>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex flex-1 flex-col min-w-0">
          {/* Header - Landing page style with backdrop blur */}
          <header className="sticky top-0 z-50 flex h-14 sm:h-16 items-center justify-between border-b bg-background/80 backdrop-blur-sm px-3 sm:px-4 md:px-6 gap-3">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="h-9 w-9 sm:h-10 sm:w-10 touch-manipulation" />
              
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-md bg-foreground shrink-0">
                  <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5 text-background" />
                </div>
                <div className="flex flex-col min-w-0 hidden sm:block">
                  <span className="text-sm sm:text-base font-bold truncate">SchoolHub</span>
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
                className="relative h-9 w-9 sm:h-10 sm:w-10 touch-manipulation"
                onClick={() => setNotificationsOpen(true)}
              >
                <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
                {unreadCount && unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-9 w-9 sm:h-10 sm:w-10 touch-manipulation"
                asChild
              >
                <NavLink to="/settings" aria-label="Settings">
                  <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
                </NavLink>
              </Button>
            </div>
          </header>

          {/* Main Content - Optimized for all screen sizes */}
          <main className="flex-1 overflow-y-auto overflow-x-hidden bg-muted/30 p-3 sm:p-4 md:p-5 lg:p-6">
            <div className="mx-auto w-full max-w-full sm:max-w-[95%] md:max-w-6xl lg:max-w-7xl xl:max-w-[90rem] space-y-4 sm:space-y-5 md:space-y-6">
              {children}
            </div>
          </main>
        </div>
      </div>

      {/* Notifications Sheet - Mobile optimized */}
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
    </SidebarProvider>
  );
}
