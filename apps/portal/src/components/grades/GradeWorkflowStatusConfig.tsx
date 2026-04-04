import { SvgIconComponent } from "@mui/icons-material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SendIcon from "@mui/icons-material/Send";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";

export type GradeStatus =
  | "draft"
  | "submitted"
  | "hod_verified"
  | "exam_verified"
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
  hod_verified: {
    label: "HOD Verified",
    color: "secondary.main",
    icon: CheckCircleIcon,
    description: "Awaiting Exam Officer verification",
  },
  exam_verified: {
    label: "Exam Verified",
    color: "warning.main",
    icon: VerifiedUserIcon,
    description: "Awaiting Principal release",
  },
  released: {
    label: "Released",
    color: "success.main",
    icon: CheckCircleIcon,
    description: "Visible to students",
  },
};
