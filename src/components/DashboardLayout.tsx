import { ReactNode, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex flex-1 flex-col min-w-0">
          {/* Header - Fully responsive with safe touch targets */}
          <header className="sticky top-0 z-40 flex h-14 sm:h-16 items-center justify-between border-b bg-background/95 backdrop-blur-lg px-3 sm:px-4 md:px-6 gap-3">
            <SidebarTrigger className="h-9 w-9 sm:h-10 sm:w-10 touch-manipulation" />
            
            <div className="flex items-center gap-2 sm:gap-3">
              <Button 
                variant="ghost" 
                size="icon" 
                className="relative h-9 w-9 sm:h-10 sm:w-10 touch-manipulation"
                onClick={() => setNotificationsOpen(true)}
              >
                <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-destructive animate-pulse" />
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
              Stay updated with your latest notifications
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-4 overflow-y-auto max-h-[calc(100vh-120px)]">
            <p className="text-sm text-muted-foreground">No new notifications</p>
          </div>
        </SheetContent>
      </Sheet>
    </SidebarProvider>
  );
}
