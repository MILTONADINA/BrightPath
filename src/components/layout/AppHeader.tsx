/**
 * Application Header
 * Global header with notifications, language switcher, and profile menu
 */

import { Link } from "react-router-dom";
import { Bell, Globe, User, LogOut, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function AppHeader() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const initials = profile?.full_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase() || 'U';

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-20 sm:h-16 items-center justify-between px-5 sm:px-4 lg:px-6">
        {/* Left side - spacing for mobile menu */}
        <div className="flex items-center gap-5 sm:gap-4 lg:hidden">
          <div className="w-14 sm:w-12" /> {/* Spacer for mobile menu button */}
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-3 sm:gap-2 ml-auto">
          {/* Language Switcher */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-14 w-14 sm:h-10 sm:w-10 touch-manipulation">
                <Globe className="h-7 w-7 sm:h-5 sm:w-5" />
                <span className="sr-only">Language</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 sm:w-48 bg-popover/95 backdrop-blur-sm z-50 p-2 sm:p-1">
              <DropdownMenuLabel className="text-lg sm:text-sm py-3 sm:py-1.5">Language</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-lg sm:text-sm cursor-pointer touch-manipulation py-4 sm:py-2">English</DropdownMenuItem>
              <DropdownMenuItem className="text-lg sm:text-sm cursor-pointer touch-manipulation py-4 sm:py-2">Français</DropdownMenuItem>
              <DropdownMenuItem className="text-lg sm:text-sm cursor-pointer touch-manipulation py-4 sm:py-2">Kiswahili</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="h-14 w-14 sm:h-10 sm:w-10 touch-manipulation">
            <Bell className="h-7 w-7 sm:h-5 sm:w-5" />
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
    </header>
  );
}
