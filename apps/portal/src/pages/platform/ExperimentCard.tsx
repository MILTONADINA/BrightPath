import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";

interface Experiment {
  id: string;
  name: string;
  description: string;
  status: "draft" | "running" | "completed" | "stopped";
  variants: { name: string; allocation: number; conversion_rate: number }[];
  metric: string;
  tenant_count: number;
  started_at?: string;
  ended_at?: string;
  winner?: string;
}

interface ExperimentCardProps {
  experiment: Experiment;
  statusBadge: React.ReactNode;
  onStart: (id: string) => void;
  onStop: (id: string) => void;
}

export function ExperimentCard({ experiment, statusBadge, onStart, onStop }: ExperimentCardProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <CardTitle>{experiment.name}</CardTitle>
            {statusBadge}
            {experiment.winner && (
              <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
                Winner: {experiment.winner}
              </Badge>
            )}
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {experiment.status === "draft" && (
              <Button size="sm" onClick={() => onStart(experiment.id)}>
                <PlayArrowIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Start
              </Button>
            )}
            {experiment.status === "running" && (
              <Button size="sm" variant="destructive" onClick={() => onStop(experiment.id)}>
                <StopIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Stop
              </Button>
            )}
          </Box>
        </Box>
        <CardDescription>{experiment.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              <strong>Metric:</strong> {experiment.metric} • <strong>Tenants:</strong> {experiment.tenant_count}
            </Box>
            {experiment.started_at && (
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Started {formatDistanceToNow(new Date(experiment.started_at), { addSuffix: true })}
              </Box>
            )}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {experiment.variants.map((variant) => (
                <Box key={variant.name} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span className={variant.name === experiment.winner ? "font-bold text-green-600" : ""}>
                      {variant.name} ({variant.allocation}%)
                    </span>
                    <span className={variant.name === experiment.winner ? "font-bold text-green-600" : ""}>
                      {variant.conversion_rate}%
                    </span>
                  </Box>
                  <Progress value={variant.conversion_rate} sx={{ height: 8 }} />
                </Box>
              ))}
            </Box>
          </Box>
          <Box sx={{ height: '150px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={experiment.variants} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" domain={[0, 100]} />
                <YAxis type="category" dataKey="name" width={80} />
                <Tooltip />
                <Bar dataKey="conversion_rate" fill="hsl(var(--primary))" name="Conversion %" />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
