/**
 * Environment Variables Manager
 * Platform Admin - Manage runtime config without redeploying
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SettingsIcon from "@mui/icons-material/Settings";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface EnvVariable {
  key: string;
  value: string;
  is_secret: boolean;
  category: "general" | "api" | "email" | "sms" | "payment" | "storage";
  description?: string;
  updated_at: string;
}

const DEFAULT_VARIABLES: EnvVariable[] = [
  { key: "APP_ENV", value: "production", is_secret: false, category: "general", description: "Application environment", updated_at: new Date().toISOString() },
  { key: "APP_DEBUG", value: "false", is_secret: false, category: "general", description: "Debug mode", updated_at: new Date().toISOString() },
  { key: "SUPABASE_URL", value: "https://xxx.supabase.co", is_secret: false, category: "api", description: "Supabase project URL", updated_at: new Date().toISOString() },
  { key: "SUPABASE_ANON_KEY", value: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpX...", is_secret: true, category: "api", description: "Supabase anonymous key", updated_at: new Date().toISOString() },
];

export default function EnvironmentVariablesManager() {
  const { t } = useTranslation('pages');
  const { toast } = useToast();
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newVar, setNewVar] = useState<Partial<EnvVariable>>({ category: "general", is_secret: false });
  const [filterCategory, setFilterCategory] = useState<string>("all");

  // Use hooks instead of inline Supabase calls
  const { data: savedVariables, isLoading, error: savedVariablesError } = usePlatformSettingsValue<EnvVariable[]>("environment_variables");
  const saveMutation = useSavePlatformSettingsValue();

  const variables = savedVariables || DEFAULT_VARIABLES;

  const handleSave = (vars: EnvVariable[]) => {
    saveMutation.mutate({ key: "environment_variables", value: vars }, {
      onSuccess: () => toast({ title: "Environment variables saved" }),
    });
  };

  // Add variable
  const handleAdd = () => {
    if (!newVar.key || !newVar.value) return;
    const updatedVars = [...variables, { ...newVar, updated_at: new Date().toISOString() } as EnvVariable];
    handleSave(updatedVars);
    setDialogOpen(false);
    setNewVar({ category: "general", is_secret: false });
  };

  // Delete variable
  const handleDelete = (key: string) => {
    handleSave(variables.filter(v => v.key !== key));
  };

  // Update variable
  const handleUpdate = (key: string, value: string) => {
    handleSave(variables.map(v => v.key === key ? { ...v, value, updated_at: new Date().toISOString() } : v));
  };


  const toggleShowSecret = (key: string) => {
    setShowSecrets(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredVariables = filterCategory === "all"
    ? variables
    : variables?.filter(v => v.category === filterCategory);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "api": return "bg-blue-100 text-blue-800";
      case "email": return "bg-green-100 text-green-800";
      case "sms": return "bg-purple-100 text-purple-800";
      case "payment": return "bg-yellow-100 text-yellow-800";
      case "storage": return "bg-orange-100 text-orange-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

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
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Environment Variables</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage runtime configuration without redeploying
            </Box>
          </div>
          <Button onClick={() => setDialogOpen(true)}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Add Variable
          </Button>
        </Box>

        <Alert>
          <SettingsIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Changes here are stored in the database and override defaults.
            For security, never expose secret values in client-side code.
          </AlertDescription>
        </Alert>

        {/* Filter */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Label>Filter by category:</Label>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger sx={{ width: 160 }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="general">General</SelectItem>
              <SelectItem value="api">API</SelectItem>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="sms">SMS</SelectItem>
              <SelectItem value="payment">Payment</SelectItem>
              <SelectItem value="storage">Storage</SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {/* Variables Table */}
        <Card>
          <CardHeader>
            <CardTitle>Variables ({filteredVariables?.length || 0})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Key</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Secret</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredVariables?.map((variable) => (
                  <TableRow key={variable.key}>
                    <TableCell>
                      <div>
                        <Box sx={{  fontFamily: 'monospace' ,  fontWeight: 500  }}>{variable.key}</Box>
                        {variable.description && (
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{variable.description}</Box>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Input
                          type={variable.is_secret && !showSecrets[variable.key] ? "password" : "text"}
                          value={variable.value}
                          onChange={(e) => handleUpdate(variable.key, e.target.value)}
                          sx={{ fontFamily: 'monospace', width: 256 }}
                        />
                        {variable.is_secret && (
                          <Tooltip title={showSecrets[variable.key] ? "Hide Secret" : "Show Secret"}>
                            <IconButton
                              size="small"
                              onClick={() => toggleShowSecret(variable.key)}
                            >
                              {showSecrets[variable.key] ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge className={getCategoryColor(variable.category)}>
                        {variable.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {variable.is_secret && <Badge variant="destructive">Secret</Badge>}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Delete Variable">
                        <IconButton
                          size="small"
                          onClick={() => handleDelete(variable.key)}
                          sx={{ color: 'error.main' }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Add Variable Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Environment Variable</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Key</Label>
                <Input
                  value={newVar.key || ""}
                  onChange={(e) => setNewVar({ ...newVar, key: e.target.value.toUpperCase() })}
                  placeholder="MY_VARIABLE"
                  sx={{ fontFamily: 'monospace' }}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Value</Label>
                <Input
                  value={newVar.value || ""}
                  onChange={(e) => setNewVar({ ...newVar, value: e.target.value })}
                  placeholder="value"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Category</Label>
                <Select
                  value={newVar.category}
                  onValueChange={(v) => setNewVar({ ...newVar, category: v as EnvVariable["category"] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="api">API</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="payment">Payment</SelectItem>
                    <SelectItem value="storage">Storage</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Description (optional)</Label>
                <Input
                  value={newVar.description || ""}
                  onChange={(e) => setNewVar({ ...newVar, description: e.target.value })}
                  placeholder="What this variable does"
                />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  checked={newVar.is_secret || false}
                  onCheckedChange={(v) => setNewVar({ ...newVar, is_secret: v })}
                />
                <Label>Mark as secret</Label>
              </Box>
            </Box>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleAdd} disabled={!newVar.key || !newVar.value}>Add Variable</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
