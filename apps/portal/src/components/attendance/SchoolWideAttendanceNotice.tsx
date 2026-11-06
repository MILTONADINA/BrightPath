import Box from "@mui/material/Box";

/**
 * Shown in place of school-wide attendance figures to roles outside
 * INV-TENANCY-020. Neutral status text, not an error: the figures are
 * withheld by role, not unavailable.
 */
export function SchoolWideAttendanceNotice() {
  return (
    <Box
      role="status"
      sx={{ p: 2, borderRadius: 1, border: 1, borderColor: 'divider', color: 'text.secondary', fontSize: '0.875rem' }}
    >
      School-wide attendance figures are for school leadership only.
    </Box>
  );
}
