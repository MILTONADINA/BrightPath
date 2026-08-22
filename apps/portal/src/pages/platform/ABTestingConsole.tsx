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
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ExperimentCard } from "./ExperimentCard";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";

import Alert from "@mui/material/Alert";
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



export default function ABTestingConsole() {
  const { toast, } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Experiment | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: savedExperiments, isLoading, error, } = usePlatformSettingsValue<Experiment[]>("ab_experiments");
  const saveMutation = useSavePlatformSettingsValue();

  // No fabricated fallback. A tenant with no stored experiments used to be
  // shown two invented ones — 45 and 120 tenants enrolled, 12.5%/15.8% and
  // 65%/82% conversion, and a declared winner — which the stat tiles counted
  // as running/completed. Worse, handleSave computed the next list FROM this
  // value, so creating one real experiment would have PERSISTED both fakes
  // into tenant_admin_settings.
  const experiments = savedExperiments ?? [];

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
          <CircularProgress size={32} />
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
              Experiment register — no traffic is split and no variant is served from here
            </Box>
          </div>
          <Button onClick={handleNew}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Experiment
          </Button>
        </Box>

        <Alert severity="warning" data-testid="ab-experiments-not-served">
          Stored, not served. Marking an experiment "running" records its status only —
          nothing reads this register, so no user is assigned a variant and the
          allocations and conversion rates below are operator-entered notes, not
          measurements.
        </Alert>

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
        {experiments.length === 0 ? (
          <Box
            data-testid="no-experiments"
            sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}
          >
            <Box component="p">No experiments yet</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
              Create one to start testing a change against a control group.
            </Box>
          </Box>
        ) : (
          experiments.map((experiment) => (
            <ExperimentCard
              key={experiment.id}
              experiment={experiment}
              statusBadge={getStatusBadge(experiment.status)}
              onStart={(id) => toggleExperiment(id, "start")}
              onStop={(id) => toggleExperiment(id, "stop")}
            />
          ))
        )}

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
