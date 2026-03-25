/**
 * A/B Testing Console
 * Platform Admin - Track feature experiments across tenants
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import ScienceIcon from "@mui/icons-material/Science";
import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatDistanceToNow } from "date-fns";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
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

const DEFAULT_EXPERIMENTS: Experiment[] = [
  {
    id: "exp-1",
    name: "New Dashboard Layout",
    description: "Testing simplified dashboard with fewer widgets",
    status: "running",
    variants: [
      { name: "Control", allocation: 50, conversion_rate: 12.5 },
      { name: "Simplified", allocation: 50, conversion_rate: 15.8 },
    ],
    metric: "User engagement score",
    tenant_count: 45,
    started_at: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "exp-2",
    name: "Onboarding Flow v2",
    description: "Guided setup wizard vs. self-serve",
    status: "completed",
    variants: [
      { name: "Self-serve", allocation: 50, conversion_rate: 65 },
      { name: "Wizard", allocation: 50, conversion_rate: 82 },
    ],
    metric: "Setup completion rate",
    tenant_count: 120,
    started_at: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    ended_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    winner: "Wizard",
  },
];

export default function ABTestingConsole() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Experiment | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: savedExperiments, isLoading, error: savedExperimentsError } = usePlatformSettingsValue<Experiment[]>("ab_experiments");
  const saveMutation = useSavePlatformSettingsValue();

  const experiments = savedExperiments || DEFAULT_EXPERIMENTS;

  const handleSave = (experiment: Experiment) => {
    const isNew = !experiments.find(e => e.id === experiment.id);
    const updated = isNew ? [...experiments, experiment] : experiments.map(e => e.id === experiment.id ? experiment : e);
    
    saveMutation.mutate({ key: "ab_experiments", value: updated }, {
      onSuccess: () => {
        toast({ title: "Experiment saved" });
        setDialogOpen(false);
        setEditing(null);
      },
    });
  };

  // Start/Stop experiment
  const toggleExperiment = (id: string, action: "start" | "stop") => {
    const experiment = experiments.find(e => e.id === id);
    if (!experiment) return;

    const updated = {
      ...experiment,
      status: action === "start" ? "running" : "stopped",
      started_at: action === "start" ? new Date().toISOString() : experiment.started_at,
      ended_at: action === "stop" ? new Date().toISOString() : undefined,
    } as Experiment;

    handleSave(updated);
  };


  const handleNew = () => {
    setEditing({
      id: `exp-${Date.now()}`,
      name: "",
      description: "",
      status: "draft",
      variants: [
        { name: "Control", allocation: 50, conversion_rate: 0 },
        { name: "Variant A", allocation: 50, conversion_rate: 0 },
      ],
      metric: "",
      tenant_count: 0,
    });
    setDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "running": return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Running</Badge>;
      case "completed": return <Badge variant="default">Completed</Badge>;
      case "stopped": return <Badge variant="destructive">Stopped</Badge>;
      default: return <Badge variant="outline">Draft</Badge>;
    }
  };

  const runningCount = experiments?.filter(e => e.status === "running").length || 0;
  const completedCount = experiments?.filter(e => e.status === "completed").length || 0;

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>A/B Testing</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Track feature experiments across tenants
            </Box>
          </div>
          <Button onClick={handleNew}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Experiment
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Experiments</CardTitle>
              <ScienceIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{experiments?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Running</CardTitle>
              <PlayArrowIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{runningCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{completedCount}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Experiments */}
        {experiments?.map((experiment) => (
          <Card key={experiment.id}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <CardTitle>{experiment.name}</CardTitle>
                  {getStatusBadge(experiment.status)}
                  {experiment.winner && (
                    <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
                      Winner: {experiment.winner}
                    </Badge>
                  )}
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  {experiment.status === "draft" && (
                    <Button size="sm" onClick={() => toggleExperiment(experiment.id, "start")}>
                      <PlayArrowIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Start
                    </Button>
                  )}
                  {experiment.status === "running" && (
                    <Button size="sm" variant="destructive" onClick={() => toggleExperiment(experiment.id, "stop")}>
                      <StopIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Stop
                    </Button>
                  )}
                </Box>
              </Box>
              <CardDescription>{experiment.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    <strong>Metric:</strong> {experiment.metric} • <strong>Tenants:</strong> {experiment.tenant_count}
                  </Box>
                  {experiment.started_at && (
                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Started {formatDistanceToNow(new Date(experiment.started_at), { addSuffix: true })}
                    </Box>
                  )}

                  {/* Variant Results */}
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

                {/* Chart */}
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
        ))}

        {/* New Experiment Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent sx={{ maxWidth: 'lg' }}>
            <DialogHeader>
              <DialogTitle>New Experiment</DialogTitle>
            </DialogHeader>
            {editing && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Name</Label>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Description</Label>
                  <Textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Success Metric</Label>
                  <Input value={editing.metric} onChange={(e) => setEditing({ ...editing, metric: e.target.value })} placeholder="e.g., Conversion rate" />
                </Box>
              </Box>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => editing && handleSave(editing)}>Create Experiment</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
