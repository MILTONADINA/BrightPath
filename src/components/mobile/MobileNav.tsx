import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CloseIcon from "@mui/icons-material/Close";
import HomeIcon from "@mui/icons-material/Home";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import MenuIcon from "@mui/icons-material/Menu";
import PeopleIcon from "@mui/icons-material/People";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const mobileNavItems = [
  { title: "Dashboard", url: "/dashboard", icon: HomeIcon },
  { title: "Students", url: "/students", icon: PeopleIcon },
  { title: "Attendance", url: "/attendance", icon: CalendarTodayIcon },
  { title: "Grades", url: "/grades", icon: MenuBookIcon },
  { title: "Fees", url: "/fees", icon: AttachMoneyIcon },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-background border-t">
      <div className="flex items-center justify-around h-16">
        {mobileNavItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.url;
          return (
            <Link
              key={item.url}
              to={item.url}
              className={`flex flex-col items-center gap-1 p-2 transition-all duration-200 hover-scale ${
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-5 w-5 icon-pulse" />
              <span className="text-xs">{item.title}</span>
            </Link>
          );
        })}

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="flex flex-col items-center gap-1 p-2" aria-label="Open menu">
              <MenuIcon className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs">More</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[80vh]">
            <div className="space-y-4 py-4">
              <div className="flex items-center justify-between px-4">
                <h2 className="text-lg font-semibold">Menu</h2>
                <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close menu">
                  <CloseIcon className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>
              <div className="grid gap-2 px-4">
                {mobileNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.url;
                  return (
                    <Link
                      key={item.url}
                      to={item.url}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-3 p-3 rounded-lg transition-all duration-300 ${
                        isActive
                          ? "bg-primary text-primary-foreground shadow-md"
                          : "hover:bg-muted hover:shadow-md hover:-translate-y-0.5"
                      }`}
                    >
                      <Icon className="h-5 w-5 icon-pulse" />
                      <span className="font-medium">{item.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
