/**
 * Mean Scores Dashboard
 *
 * PG-90-2: mean-score aggregation is not published, and whether it is built,
 * reused or retired is an owner decision. The page says so and asks for nothing.
 */

import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import { PageHeader } from "@/components/shared/PageHeader";

export default function MeanScoresDashboard() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Mean Scores Dashboard" description="Department and class mean scores" />
      <Alert severity="info">
        <AlertTitle>Mean scores are not available</AlertTitle>
        This system does not compute or show department or class mean scores, or
        the assessment coverage that accompanies them.
      </Alert>
    </Box>
  );
}
