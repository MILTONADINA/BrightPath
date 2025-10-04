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
        <div className="flex flex-1 flex-col">
          {/* Header */}
          <header className="sticky top-0 z-40 flex h-12 sm:h-14 md:h-16 items-center justify-between border-b bg-background/80 backdrop-blur-lg px-2 sm:px-4">
            <SidebarTrigger className="h-7 w-7 sm:h-8 sm:w-8" />
            <div className="flex items-center gap-2">
              <Button 
                variant="ghost" 
                size="icon" 
                className="relative h-8 w-8 sm:h-10 sm:w-10"
                onClick={() => setNotificationsOpen(true)}
              >
                <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
                <span className="absolute right-0.5 top-0.5 sm:right-1 sm:top-1 h-2 w-2 rounded-full bg-destructive" />
              </Button>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 overflow-auto bg-muted/30 p-2 sm:p-3 md:p-4 lg:p-6">
            <div className="mx-auto w-full max-w-[100%] sm:max-w-[95%] md:max-w-6xl lg:max-w-7xl">
              {children}
            </div>
          </main>
        </div>
      </div>

      {/* Notifications Sheet */}
      <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Notifications</SheetTitle>
            <SheetDescription>
              Stay updated with your latest notifications
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-4">
            <p className="text-sm text-muted-foreground">No new notifications</p>
          </div>
        </SheetContent>
      </Sheet>
    </SidebarProvider>
  );
}
