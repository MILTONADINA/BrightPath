import { useState, useEffect } from "react";
import { onActivate } from "@/lib/a11y/activate";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Checkbox from "@mui/material/Checkbox";
import CloseIcon from "@mui/icons-material/Close";
import SchoolIcon from "@mui/icons-material/School";
import GroupAddIcon from "@mui/icons-material/GroupAdd";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PaymentIcon from "@mui/icons-material/Payment";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import PaletteIcon from "@mui/icons-material/Palette";
import ExtensionIcon from "@mui/icons-material/Extension";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";

const STORAGE_KEY = "brightpath_setup_checklist";
const DISMISSED_KEY = "brightpath_setup_checklist_dismissed";

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: React.ElementType;
  optional?: boolean;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "add_class",
    label: "Add your first class",
    description: "Create a class or grade section",
    href: "/school-admin/classes",
    icon: SchoolIcon,
  },
  {
    id: "invite_teacher",
    label: "Invite a teacher",
    description: "Send an invite to your first staff member",
    href: "/staff?action=invite",
    icon: GroupAddIcon,
  },
  {
    id: "add_students",
    label: "Add students",
    description: "Enroll students or import from CSV",
    href: "/students?action=new",
    icon: PersonAddIcon,
  },
  {
    id: "setup_fees",
    label: "Set up fee collection",
    description: "Configure fee structures and payment methods",
    href: "/finance/fee-structures",
    icon: PaymentIcon,
  },
  {
    id: "academic_year",
    label: "Configure academic year",
    description: "Set up terms, semesters, and calendar",
    href: "/settings/academic",
    icon: CalendarMonthIcon,
  },
  {
    id: "branding",
    label: "Customize school branding",
    description: "Add your logo and school colors",
    href: "/settings/branding",
    icon: PaletteIcon,
    optional: true,
  },
  {
    id: "integrations",
    label: "Set up integrations",
    description: "Connect SMS, payments, and other services",
    href: "/settings/integrations",
    icon: ExtensionIcon,
    optional: true,
  },
];

export function SetupChecklist() {
  const navigate = useNavigate();
  const [completedItems, setCompletedItems] = useState<string[]>([]);
  const [isDismissed, setIsDismissed] = useState(false);

  // Load state from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setCompletedItems(JSON.parse(stored));
      }
      const dismissed = localStorage.getItem(DISMISSED_KEY);
      if (dismissed === "true") {
        setIsDismissed(true);
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const toggleItem = (id: string) => {
    setCompletedItems((prev) => {
      const next = prev.includes(id)
        ? prev.filter((i) => i !== id)
        : [...prev, id];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore localStorage errors
      }
      return next;
    });
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, "true");
    } catch {
      // Ignore localStorage errors
    }
  };

  if (isDismissed) {
    return null;
  }

  const completedCount = completedItems.length;
  const totalCount = CHECKLIST_ITEMS.length;
  const progress = (completedCount / totalCount) * 100;

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, sm: 3 },
        borderRadius: 2,
        border: "1px solid rgba(0,0,0,0.08)",
        bgcolor: "background.paper",
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          mb: 2,
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Get Started
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {completedCount} of {totalCount} completed
          </Typography>
        </Box>
        <IconButton
          size="small"
          onClick={handleDismiss}
          aria-label="Dismiss setup checklist"
          sx={{ mt: -0.5, mr: -0.5 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Progress Bar */}
      <LinearProgress
        variant="determinate"
        value={progress}
        aria-label="Setup progress"
        sx={{
          mb: 2,
          height: 6,
          borderRadius: 3,
          bgcolor: "grey.200",
          "& .MuiLinearProgress-bar": { borderRadius: 3 },
        }}
      />

      {/* Checklist Items */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
        {CHECKLIST_ITEMS.map((item) => {
          const isCompleted = completedItems.includes(item.id);
          const Icon = item.icon;
          return (
            <Box
              key={item.id}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                p: 1,
                borderRadius: 1.5,
                cursor: "pointer",
                transition: "background-color 150ms",
                "&:hover": { bgcolor: "action.hover" },
                opacity: isCompleted ? 0.6 : 1,
              }}
              onClick={() => navigate(item.href)} role="button" tabIndex={0} onKeyDown={onActivate(() => { navigate(item.href) })}>
              <Checkbox
                checked={isCompleted}
                onChange={(e) => {
                  e.stopPropagation();
                  toggleItem(item.id);
                }}
                onClick={(e) => e.stopPropagation()}
                size="small"
                sx={{ p: 0.5 }}
                inputProps={{ "aria-label": `Mark "${item.label}" as ${isCompleted ? "incomplete" : "complete"}` }}
              />
              <Icon
                sx={{
                  fontSize: 20,
                  color: isCompleted ? "text.disabled" : "text.primary",
                  flexShrink: 0,
                }}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 500,
                    textDecoration: isCompleted ? "line-through" : "none",
                    color: isCompleted ? "text.disabled" : "text.primary",
                  }}
                >
                  {item.label}
                  {item.optional && (
                    <Typography
                      component="span"
                      variant="caption"
                      sx={{ ml: 0.5, color: "text.secondary", fontWeight: 400 }}
                    >
                      (optional)
                    </Typography>
                  )}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: isCompleted ? "text.disabled" : "text.secondary",
                    display: { xs: "none", sm: "block" },
                  }}
                >
                  {item.description}
                </Typography>
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* Footer actions */}
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          gap: 1,
          mt: 2,
          pt: 2,
          borderTop: "1px solid",
          borderColor: "divider",
        }}
      >
        <Button
          variant="outlined"
          size="small"
          startIcon={<AutoFixHighIcon />}
          onClick={() => navigate("/onboarding/school-admin")}
          sx={{ textTransform: "none", fontWeight: 500, flex: 1 }}
        >
          Guided Setup
        </Button>
        <Button
          variant="text"
          size="small"
          onClick={handleDismiss}
          sx={{
            textTransform: "none",
            color: "text.secondary",
            fontWeight: 400,
          }}
        >
          I'll do this later
        </Button>
      </Box>
    </Paper>
  );
}
