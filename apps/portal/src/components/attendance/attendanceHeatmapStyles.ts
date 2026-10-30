import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";

// All colours are theme tokens so they follow light/dark. Colour alone cannot
// carry the status (warning.main is ~1.7:1 on white and Late/Half day are both
// amber), so Late gets a darker outline and Half day a diagonal stripe.
const HALF_DAY_STRIPE =
  "repeating-linear-gradient(45deg, rgba(255,255,255,0.65) 0 2px, transparent 2px 5px)";

/** sx for a heatmap cell or legend swatch of the given status. */
export const heatmapStatusSx = (status: string) => {
  switch (status) {
    case ATTENDANCE_STATUS_VALUES.PRESENT:
      return { bgcolor: "success.main", "&:hover": { bgcolor: "success.dark" } };
    case ATTENDANCE_STATUS_VALUES.ABSENT:
      return { bgcolor: "error.main", "&:hover": { bgcolor: "error.dark" } };
    case ATTENDANCE_STATUS_VALUES.LATE:
      return {
        bgcolor: "warning.main",
        boxShadow: "inset 0 0 0 1px",
        color: "warning.dark",
        "&:hover": { bgcolor: "warning.main", opacity: 0.8 },
      };
    case ATTENDANCE_STATUS_VALUES.HALF_DAY:
      return {
        bgcolor: "warning.dark",
        backgroundImage: HALF_DAY_STRIPE,
        "&:hover": { bgcolor: "warning.dark", opacity: 0.8 },
      };
    case ATTENDANCE_STATUS_VALUES.EXCUSED:
      return { bgcolor: "info.main", "&:hover": { bgcolor: "info.dark" } };
    case "none":
      return { bgcolor: "action.hover", "&:hover": { bgcolor: "action.selected" } };
    default:
      return { bgcolor: "grey.300", "&:hover": { bgcolor: "grey.400" } };
  }
};

/** Legend swatch: the cell style without its hover state. */
export const heatmapSwatchSx = (status: string) => {
  const { "&:hover": _hover, ...rest } = heatmapStatusSx(status);
  return rest;
};
