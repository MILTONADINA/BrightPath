/**
 * Application Header
 * Global header with notifications, language switcher, and profile menu
 */

import { Bell, Globe, User, LogOut } from "lucide-react";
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
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 sm:h-16 items-center justify-between px-4 sm:px-4 lg:px-6">
        {/* Left side - spacing for mobile menu */}
        <div className="flex items-center gap-4 sm:gap-4 lg:hidden">
          <div className="w-12" /> {/* Spacer for mobile menu button */}
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-2 sm:gap-2 ml-auto">
          {/* Language Switcher */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-11 w-11 sm:h-10 sm:w-10 min-h-[44px] sm:min-h-[40px] min-w-[44px] sm:min-w-[40px] touch-manipulation">
                <Globe className="h-6 w-6 sm:h-5 sm:w-5" />
                <span className="sr-only">Language</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 sm:w-48 bg-popover z-50 p-2 sm:p-1">
              <DropdownMenuLabel className="text-base sm:text-sm py-2 sm:py-1.5">Language</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-base sm:text-sm cursor-pointer touch-manipulation min-h-[44px] sm:min-h-[36px] py-3 sm:py-2">English</DropdownMenuItem>
              <DropdownMenuItem className="text-base sm:text-sm cursor-pointer touch-manipulation min-h-[44px] sm:min-h-[36px] py-3 sm:py-2">Français</DropdownMenuItem>
              <DropdownMenuItem className="text-base sm:text-sm cursor-pointer touch-manipulation min-h-[44px] sm:min-h-[36px] py-3 sm:py-2">Kiswahili</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="h-11 w-11 sm:h-10 sm:w-10 min-h-[44px] sm:min-h-[40px] min-w-[44px] sm:min-w-[40px] touch-manipulation">
            <Bell className="h-6 w-6 sm:h-5 sm:w-5" />
            <span className="sr-only">Notifications</span>
          </Button>

          {/* Profile Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-11 w-11 sm:h-10 sm:w-10 min-h-[44px] sm:min-h-[40px] min-w-[44px] sm:min-w-[40px] rounded-full touch-manipulation">
                <Avatar className="h-11 w-11 sm:h-10 sm:w-10">
                  <AvatarImage src={profile?.avatar_url || undefined} />
                  <AvatarFallback className="text-base sm:text-sm">{initials}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 sm:w-64 bg-popover z-50 p-2 sm:p-1">
              <DropdownMenuLabel className="py-3 sm:py-2">
                <div className="flex flex-col space-y-1.5 sm:space-y-1">
                  <p className="text-base sm:text-sm font-medium leading-none truncate">
                    {profile?.full_name || 'User'}
                  </p>
                  <p className="text-sm sm:text-xs leading-none text-muted-foreground truncate">
                    {profile?.email}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/profile')} className="cursor-pointer touch-manipulation min-h-[44px] sm:min-h-[36px] py-3 sm:py-2">
                <User className="mr-3 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                <span className="text-base sm:text-sm">My Account</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer text-destructive focus:text-destructive touch-manipulation min-h-[44px] sm:min-h-[36px] py-3 sm:py-2">
                <LogOut className="mr-3 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                <span className="text-base sm:text-sm">Sign Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
