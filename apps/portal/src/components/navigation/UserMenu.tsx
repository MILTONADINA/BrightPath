import { useAuth } from "@/contexts/AuthContext";
import LogoutIcon from "@mui/icons-material/Logout";
import PersonIcon from "@mui/icons-material/Person";
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";

export function UserMenu() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const getInitials = (name?: string | null) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      void navigate("/auth"); // navigate never rejects
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" sx={{ position: 'relative', height: 40, width: 40, borderRadius: '50%' }} aria-label="Open account menu">
            <Avatar>
              <AvatarFallback>{getInitials(profile?.full_name)}</AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent sx={{ width: 224 }} align="end">
          <DropdownMenuLabel>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}>
                {profile?.full_name || "User"}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', lineHeight: 1 }}>
                {user?.email}
              </Box>
            </Box>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={() => void navigate("/settings")}>
            <PersonIcon sx={{ mr: 1, height: 16, width: 16 }} />
            <span>Profile</span>
          </DropdownMenuItem>

          <DropdownMenuItem onClick={() => void navigate("/settings")}>
            <SettingsIcon sx={{ mr: 1, height: 16, width: 16 }} />
            <span>Settings</span>
          </DropdownMenuItem>

          <DropdownMenuItem onClick={() => void navigate("/settings/security")}>
            <SecurityIcon sx={{ mr: 1, height: 16, width: 16 }} />
            <span>Security</span>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={() => { void handleSignOut(); }}>
            <LogoutIcon sx={{ mr: 1, height: 16, width: 16 }} />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </Box>
  );
}
