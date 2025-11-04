/**
 * Application Header
 * Global header with notifications, language switcher, accessibility, and profile menu
 */

import { Link } from "react-router-dom";
import { Bell, User, LogOut, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { supabase } from "@/integrations/supabase/client.ts";
import { useState } from "react";

export function AppHeader() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const initials = profile?.full_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase() || 'U';

  // Count unread notifications
  const { data: unreadCount } = useQuery({
    queryKey: ["unread-notifications", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;

      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", profile.id)
        .eq("status", "pending");

      if (error) return 0;
      return count || 0;
    },
    enabled: !!profile?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-20 sm:h-16 items-center justify-between px-5 sm:px-4 lg:px-6">
        {/* Left side - spacing for mobile menu */}
        <div className="flex items-center gap-5 sm:gap-4 lg:hidden">
          <div className="w-14 sm:w-12" /> {/* Spacer for mobile menu button */}
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-3 sm:gap-2 ml-auto">
          <OfflineIndicator />
          <LanguageSelector />
          <AccessibilityMenu />
          
          {/* Notifications */}
          <Button 
            variant="ghost" 
            size="icon" 
            className="relative h-14 w-14 sm:h-10 sm:w-10 touch-manipulation"
            onClick={() => setNotificationsOpen(true)}
          >
            <Bell className="h-7 w-7 sm:h-5 sm:w-5" />
            {unreadCount && unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-7 w-7 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-destructive text-xs sm:text-[10px] font-bold text-destructive-foreground animate-bounce-subtle">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
            <span className="sr-only">Notifications</span>
          </Button>

          {/* Profile Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-14 w-14 sm:h-10 sm:w-10 rounded-full touch-manipulation">
                <Avatar className="h-14 w-14 sm:h-10 sm:w-10">
                  <AvatarImage src={profile?.avatar_url || undefined} />
                  <AvatarFallback className="text-lg sm:text-sm">{initials}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 sm:w-64 bg-popover/95 backdrop-blur-sm z-50 p-2 sm:p-1">
              <DropdownMenuLabel className="py-4 sm:py-2">
                <div className="flex flex-col space-y-2 sm:space-y-1">
                  <p className="text-lg sm:text-sm font-medium leading-none truncate">
                    {profile?.full_name || 'User'}
                  </p>
                  <p className="text-base sm:text-xs leading-none text-muted-foreground truncate">
                    {profile?.email}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/profile')} className="cursor-pointer touch-manipulation py-4 sm:py-2">
                <User className="mr-4 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
                <span className="text-lg sm:text-sm">My Profile</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/settings')} className="cursor-pointer touch-manipulation py-4 sm:py-2">
                <Settings className="mr-4 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
                <span className="text-lg sm:text-sm">Settings</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer text-destructive focus:text-destructive touch-manipulation py-4 sm:py-2">
                <LogOut className="mr-4 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
                <span className="text-lg sm:text-sm">Sign Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Notifications Sheet */}
      <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <SheetContent className="w-full sm:w-[400px] sm:max-w-[90vw]">
          <SheetHeader>
            <SheetTitle className="text-2xl sm:text-xl">Notifications</SheetTitle>
            <SheetDescription className="text-base sm:text-sm">
              Stay updated with your latest messages and communications
            </SheetDescription>
          </SheetHeader>
          <div className="mt-8 sm:mt-6">
            <NotificationsPanel />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
