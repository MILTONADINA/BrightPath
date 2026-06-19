import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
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
import { Box } from "@mui/material";

const mobileNavItems = [
  { title: "Dashboard", url: "/dashboard", icon: HomeIcon },
  { title: "Students", url: "/students", icon: PeopleIcon },
  { title: "Attendance", url: "/attendance/tracker", icon: CalendarTodayIcon },
  { title: "Grades", url: "/grades/manager", icon: MenuBookIcon },
  { title: "Fees", url: "/finance/dashboard", icon: AttachMoneyIcon },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  return (
    <Box sx={{ display: { md: 'none' }, position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50, bgcolor: 'background.default', borderTop: 1, borderColor: 'divider' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', height: 64 }}>
        {mobileNavItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.url;
          return (
            <Box
              component={Link}
              key={item.url}
              to={item.url}
              sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, p: 1, transition: 'all 200ms', textDecoration: 'none', color: isActive ? 'primary.main' : 'text.secondary' }}
            >
              <Icon sx={{ height: 20, width: 20 }} />
              <Box component="span" sx={{ fontSize: '0.75rem' }}>{item.title}</Box>
            </Box>
          );
        })}

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, p: 1 }} aria-label="Open menu">
              <MenuIcon sx={{ height: 20, width: 20 }} aria-hidden="true" />
              <Box component="span" sx={{ fontSize: '0.75rem' }}>More</Box>
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" sx={{ height: '80vh' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2 }}>
                <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Menu</Box>
                <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close menu">
                  <CloseIcon sx={{ height: 20, width: 20 }} aria-hidden="true" />
                </Button>
              </Box>
              <Box sx={{ display: 'grid', gap: 1, px: 2 }}>
                {mobileNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.url;
                  return (
                    <Box
                      component={Link}
                      key={item.url}
                      to={item.url}
                      onClick={() => setOpen(false)}
                      sx={{
                        display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5,
                        borderRadius: 2, transition: 'all 300ms', textDecoration: 'none',
                        bgcolor: isActive ? 'primary.main' : undefined,
                        color: isActive ? 'primary.contrastText' : undefined,
                        boxShadow: isActive ? 3 : undefined,
                      }} role="button" tabIndex={0} onKeyDown={onActivate(() => { setOpen(false) })}>
                      <Icon sx={{ height: 20, width: 20 }} />
                      <Box component="span" sx={{ fontWeight: 500 }}>{item.title}</Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          </SheetContent>
        </Sheet>
      </Box>
    </Box>
  );
}
