import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchGradeDistributionChartData } from "@/lib/api/analytics";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { ErrorState } from "@/components/shared/ErrorState";

export function GradeDistributionChart() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["grade-distribution-chart"],
    queryFn: () => fetchGradeDistributionChartData(),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Grade Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: 'text.secondary' }}>
            Loading grade distribution...
          </Box>
        ) : error ? (
          <ErrorState error={error} title="Grade distribution unavailable" retry={() => void refetch()} />
        ) : !data || data.length === 0 ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: 'text.secondary' }}>
            No grade data available
          </Box>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="grade" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="hsl(var(--primary))" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
