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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";

import { AddEnvVariableDialog } from "./AddEnvVariableDialog";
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

  const { toast } = useToast();
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  // Local editing buffer so the input reflects typing immediately and only
  // persists on blur — avoids the server-controlled input snapping back
  // (chars lost / write burst) since the save mutation has no optimistic update.
  const [editBuffer, setEditBuffer] = useState<Record<string, string>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newVar, setNewVar] = useState<Partial<EnvVariable>>({ category: "general", is_secret: false });
  const [filterCategory, setFilterCategory] = useState<string>("all");

  // Use hooks instead of inline Supabase calls
  const { data: savedVariables, isLoading, error, } = usePlatformSettingsValue<EnvVariable[]>("environment_variables");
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

  // Buffer keystrokes locally; commit on blur.
  const handleValueChange = (key: string, value: string) => {
    setEditBuffer(prev => ({ ...prev, [key]: value }));
  };

  // Commit the buffered value on blur, only if it actually changed.
  const handleValueCommit = (key: string) => {
    const buffered = editBuffer[key];
    if (buffered === undefined) return;
    setEditBuffer(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    const current = variables.find(v => v.key === key);
    if (!current || current.value === buffered) return;
    handleSave(variables.map(v => v.key === key ? { ...v, value: buffered, updated_at: new Date().toISOString() } : v));
  };

  const toggleShowSecret = (key: string) => {
    setShowSecrets(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredVariables = filterCategory === "all"
    ? variables
    : variables?.filter(v => v.category === filterCategory);

  const getCategoryColor = (category: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (category) {
      case "api": return "secondary";
      case "email": return "success";
      case "sms": return "secondary";
      case "payment": return "warning";
      case "storage": return "warning";
      default: return "outline";
    }
  };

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
                          value={editBuffer[variable.key] ?? variable.value}
                          onChange={(e) => handleValueChange(variable.key, e.target.value)}
                          onBlur={() => handleValueCommit(variable.key)}
                          sx={{ fontFamily: 'monospace', width: 256 }}
                        />
                        {variable.is_secret && (
                          <Tooltip title={showSecrets[variable.key] ? "Hide Secret" : "Show Secret"}>
                            <IconButton
                              size="small"
                              onClick={() => toggleShowSecret(variable.key)}
                              aria-label={showSecrets[variable.key] ? "Hide secret" : "Show secret"}
                            >
                              {showSecrets[variable.key] ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getCategoryColor(variable.category)}>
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
                          aria-label={`Delete ${variable.key}`}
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
        <AddEnvVariableDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          newVar={newVar}
          setNewVar={setNewVar}
          onAdd={handleAdd}
        />
      </Box>
    </DashboardLayout>
  );
}
