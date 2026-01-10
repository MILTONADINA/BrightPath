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
      case "running": return <Badge className="bg-green-100 text-green-800">Running</Badge>;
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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">A/B Testing</h1>
            <p className="text-muted-foreground">
              Track feature experiments across tenants
            </p>
          </div>
          <Button onClick={handleNew}>
            <AddIcon className="h-4 w-4 mr-2" />
            New Experiment
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Experiments</CardTitle>
              <ScienceIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{experiments?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Running</CardTitle>
              <PlayArrowIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{runningCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{completedCount}</div>
            </CardContent>
          </Card>
        </div>

        {/* Experiments */}
        {experiments?.map((experiment) => (
          <Card key={experiment.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CardTitle>{experiment.name}</CardTitle>
                  {getStatusBadge(experiment.status)}
                  {experiment.winner && (
                    <Badge variant="default" className="bg-green-600">
                      Winner: {experiment.winner}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2">
                  {experiment.status === "draft" && (
                    <Button size="sm" onClick={() => toggleExperiment(experiment.id, "start")}>
                      <PlayArrowIcon className="h-4 w-4 mr-1" /> Start
                    </Button>
                  )}
                  {experiment.status === "running" && (
                    <Button size="sm" variant="destructive" onClick={() => toggleExperiment(experiment.id, "stop")}>
                      <StopIcon className="h-4 w-4 mr-1" /> Stop
                    </Button>
                  )}
                </div>
              </div>
              <CardDescription>{experiment.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    <strong>Metric:</strong> {experiment.metric} • <strong>Tenants:</strong> {experiment.tenant_count}
                  </div>
                  {experiment.started_at && (
                    <div className="text-sm text-muted-foreground">
                      Started {formatDistanceToNow(new Date(experiment.started_at), { addSuffix: true })}
                    </div>
                  )}

                  {/* Variant Results */}
                  <div className="space-y-2">
                    {experiment.variants.map((variant) => (
                      <div key={variant.name} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className={variant.name === experiment.winner ? "font-bold text-green-600" : ""}>
                            {variant.name} ({variant.allocation}%)
                          </span>
                          <span className={variant.name === experiment.winner ? "font-bold text-green-600" : ""}>
                            {variant.conversion_rate}%
                          </span>
                        </div>
                        <Progress value={variant.conversion_rate} className="h-2" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chart */}
                <div className="h-[150px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={experiment.variants} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" domain={[0, 100]} />
                      <YAxis type="category" dataKey="name" width={80} />
                      <Tooltip />
                      <Bar dataKey="conversion_rate" fill="hsl(var(--primary))" name="Conversion %" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {/* New Experiment Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>New Experiment</DialogTitle>
            </DialogHeader>
            {editing && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Success Metric</Label>
                  <Input value={editing.metric} onChange={(e) => setEditing({ ...editing, metric: e.target.value })} placeholder="e.g., Conversion rate" />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => editing && handleSave(editing)}>Create Experiment</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
