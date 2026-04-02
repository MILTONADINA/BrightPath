import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

interface GradeStatsProps {
  totalMarks: number;
  passingMarks: number | null | undefined;
  average: number | undefined;
  passed: number | undefined;
  failed: number | undefined;
}

export function GradeStats({
  totalMarks,
  passingMarks,
  average,
  passed,
  failed,
}: GradeStatsProps) {
  return (
    <Box
      sx={{
        gridTemplateColumns: { md: "repeat(5, 1fr)" },
        display: "grid",
        gap: 2,
      }}
    >
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription>Total Marks</CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: "1.5rem", fontWeight: 700 }}>
            {totalMarks}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription>Passing Marks</CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: "1.5rem", fontWeight: 700 }}>
            {passingMarks || "N/A"}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription>Average Score</CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: "1.5rem", fontWeight: 700 }}>
            {average?.toFixed(1) || "0"}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription>Passed</CardDescription>
        </CardHeader>
        <CardContent>
          <Box
            component="p"
            sx={{ fontSize: "1.5rem", fontWeight: 700, color: "success.main" }}
          >
            {passed || 0}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription>Failed</CardDescription>
        </CardHeader>
        <CardContent>
          <Box
            component="p"
            sx={{ fontSize: "1.5rem", fontWeight: 700, color: "error.main" }}
          >
            {failed || 0}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
