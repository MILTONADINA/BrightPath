import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { careerClusters } from "./career-exploration-options";

interface CareerClusterSelectorProps {
  selectedCluster: string | null;
  onSelect: (cluster: string) => void;
}

export function CareerClusterSelector({
  selectedCluster,
  onSelect,
}: CareerClusterSelectorProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Career Clusters</CardTitle>
        <CardDescription>Explore different career pathways</CardDescription>
      </CardHeader>
      <CardContent>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(6, 1fr)",
            },
            gap: 2,
          }}
        >
          {careerClusters.map((cluster) => (
            <Button
              key={cluster.id}
              variant={selectedCluster === cluster.name ? "default" : "outline"}
              aria-pressed={selectedCluster === cluster.name}
              onClick={() => onSelect(cluster.name)}
              sx={{
                display: "flex",
                flexDirection: "column",
                textAlign: "center",
                p: 2,
                height: "auto",
              }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 48,
                  height: 48,
                  mx: "auto",
                  borderRadius: "50%",
                  bgcolor: cluster.color,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  mb: 1,
                }}
              >
                <cluster.icon sx={{ height: 24, width: 24, color: "common.white" }} />
              </Box>
              <Box component="p" sx={{ fontSize: "0.875rem", fontWeight: 500 }}>
                {cluster.name}
              </Box>
            </Button>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
