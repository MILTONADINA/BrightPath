import DescriptionIcon from "@mui/icons-material/Description";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface ReportCardsProps {
  onGenerateStatements: () => void;
  onViewAnalysis: () => void;
}

export function ReportCards({
  onGenerateStatements,
  onViewAnalysis,
}: ReportCardsProps) {
  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: { md: "repeat(2, 1fr)" },
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Statements
          </CardTitle>
          <CardDescription>Student account statements</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            sx={{ width: "100%" }}
            onClick={onGenerateStatements}
          >
            Generate Statements
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <TrendingUpIcon sx={{ height: 20, width: 20 }} />
            Collection Analysis
          </CardTitle>
          <CardDescription>Aging and efficiency metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            sx={{ width: "100%" }}
            onClick={onViewAnalysis}
          >
            View Analysis
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
