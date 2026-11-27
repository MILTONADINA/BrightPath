import BalanceIcon from "@mui/icons-material/Balance";
import BuildIcon from "@mui/icons-material/Build";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MedicalServicesIcon from "@mui/icons-material/MedicalServices";
import WorkIcon from "@mui/icons-material/Work";

export const careerClusters = [
  { id: "health", name: "Health Sciences", icon: MedicalServicesIcon, color: "error.main" },
  { id: "engineering", name: "Engineering & Technology", icon: BuildIcon, color: "info.main" },
  { id: "business", name: "Business & Finance", icon: WorkIcon, color: "success.main" },
  { id: "arts", name: "Arts & Creative", icon: FavoriteIcon, color: "secondary.main" },
  { id: "law", name: "Law & Government", icon: BalanceIcon, color: "warning.main" },
  { id: "it", name: "Information Technology", icon: DesktopWindowsIcon, color: "primary.main" },
];
