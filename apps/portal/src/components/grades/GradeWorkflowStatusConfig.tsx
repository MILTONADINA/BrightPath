import { SvgIconComponent } from "@mui/icons-material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SendIcon from "@mui/icons-material/Send";

export type GradeStatus =
  | "draft"
  | "submitted"
  | "verified"
  | "released";

export const STATUS_CONFIG: Record<
  GradeStatus,
  {
    label: string;
    color: string;
    icon: SvgIconComponent;
    description: string;
  }
> = {
  draft: {
    label: "Draft",
    color: "grey.500",
    icon: AccessTimeIcon,
    description: "Grades being entered",
  },
  submitted: {
    label: "Submitted",
    color: "primary.main",
    icon: SendIcon,
    description: "Awaiting HOD verification",
  },
  verified: {
    label: "HOD Verified",
    color: "secondary.main",
    icon: CheckCircleIcon,
    description: "Awaiting authorized verification and release",
  },
  released: {
    label: "Released",
    color: "success.main",
    icon: CheckCircleIcon,
    description: "Visible to students",
  },
};
