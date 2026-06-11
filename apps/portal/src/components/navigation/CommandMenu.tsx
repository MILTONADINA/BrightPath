/**
 * Global command palette (Cmd/Ctrl+K) for quick navigation
 * Provides quick access to students, invoices, classes, actions
 */

import React, { useEffect, useState } from "react";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SettingsIcon from "@mui/icons-material/Settings";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

interface MenuCommand {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  keywords?: string[];
}

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const commands: MenuCommand[] = [
    {
      label: "Students",
      icon: PeopleIcon,
      action: () => navigate("/students"),
      keywords: ["students", "learners", "pupils"],
    },
    {
      label: "Invoices",
      icon: ReceiptIcon,
      action: () => navigate("/finance/invoices"),
      keywords: ["fees", "payments", "billing"],
    },
    {
      label: "Classes",
      icon: MenuBookIcon,
      action: () => navigate("/classes"),
      keywords: ["classes", "forms", "streams"],
    },
    {
      label: "Calendar",
      icon: CalendarTodayIcon,
      action: () => navigate("/calendar"),
      keywords: ["events", "schedule", "timetable"],
    },
    {
      label: "Reports",
      icon: BarChartIcon,
      action: () => navigate("/analytics"),
      keywords: ["analytics", "reports", "statistics"],
    },
    {
      label: "Messages",
      icon: ChatIcon,
      action: () => navigate("/messaging/inbox"),
      keywords: ["messages", "communication", "notifications"],
    },
    {
      label: "Grades",
      icon: DescriptionIcon,
      action: () => navigate("/grades/manager"),
      keywords: ["grades", "marks", "scores", "assessments"],
    },
    {
      label: "Settings",
      icon: SettingsIcon,
      action: () => navigate("/settings"),
      keywords: ["settings", "preferences", "configuration"],
    },
  ];

  const handleSelect = (item: MenuCommand) => {
    setOpen(false);
    item.action();
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search or jump to..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigation">
          {commands.map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem
                key={item.label}
                onSelect={() => handleSelect(item)}
              >
                <Icon sx={{ mr: 1, height: 16, width: 16 }} />
                <span>{item.label}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
