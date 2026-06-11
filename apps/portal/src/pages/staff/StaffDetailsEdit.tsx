import StaffDetails from "./StaffDetails";

/**
 * /staff/:id/edit — same StaffDetails surface opened directly in edit mode
 * (audit F-010 realignment of the directory Edit button).
 */
export default function StaffDetailsEdit() {
  return <StaffDetails initialEdit />;
}
