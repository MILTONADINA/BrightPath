/**
 * Tenant Notes / CRM
 * Platform Admin - Internal notes, tags, and custom fields per tenant
 */

import { useRef, useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import { IconButton, Tooltip } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import { useTenantCRMData, useSaveTenantCRM } from "@/hooks/usePlatformSettings";
import type { TenantCRM } from "@/lib/api/platform";

import Box from "@mui/material/Box";

const AVAILABLE_TAGS = ["high-value", "needs-attention", "upsell-opportunity", "at-risk", "trial", "partner", "vip"];

export default function TenantNotesCRM() {

  const [selectedTenant, setSelectedTenant] = useState<TenantCRM | null>(null);
  const [newNote, setNewNote] = useState("");
  const [filterTag, setFilterTag] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const selectedTenantRef = useRef<TenantCRM | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const { data: crmData, isLoading, error, } = useTenantCRMData();
  const saveMutation = useSaveTenantCRM();

  const selectTenant = (tenant: TenantCRM) => {
    selectedTenantRef.current = tenant;
    setSelectedTenant(tenant);
  };

  const updateSelectedTenant = (update: (tenant: TenantCRM) => TenantCRM) => {
    const current = selectedTenantRef.current;
    if (!current) return;

    const updated = update(current);
    selectedTenantRef.current = updated;
    setSelectedTenant(updated);
    saveQueueRef.current = saveQueueRef.current
      .then(() => saveMutation.mutateAsync(updated))
      .then(() => undefined)
      .catch(() => undefined);
  };

  const addNote = () => {
    if (!selectedTenantRef.current || !newNote.trim()) return;

    const note = {
      id: `note-${Date.now()}`,
      content: newNote,
      author: "Admin",
      created_at: new Date().toISOString(),
    };

    updateSelectedTenant((tenant) => ({
      ...tenant,
      notes: [note, ...tenant.notes],
      last_contact_at: new Date().toISOString(),
    }));
    setNewNote("");
  };

  const toggleTag = (tag: string) => {
    updateSelectedTenant((tenant) => ({
      ...tenant,
      tags: tenant.tags.includes(tag)
        ? tenant.tags.filter(t => t !== tag)
        : [...tenant.tags, tag],
    }));
  };

  const updateStatus = (status: TenantCRM["status"]) => {
    updateSelectedTenant((tenant) => ({ ...tenant, status }));
  };

  const getStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (status) {
      case "lead": return "outline";
      case "prospect": return "secondary";
      case "customer": return "success";
      case "enterprise": return "secondary";
      case "churned": return "destructive";
      default: return "outline";
    }
  };

  const filteredData = crmData?.filter(t => {
    if (filterTag !== "all" && !t.tags.includes(filterTag)) return false;
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    return true;
  });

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
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Tenant CRM</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track notes, tags, and relationships with tenants
          </Box>
        </div>

        {/* Filters */}
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger sx={{ width: 160 }}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="lead">Lead</SelectItem>
              <SelectItem value="prospect">Prospect</SelectItem>
              <SelectItem value="customer">Customer</SelectItem>
              <SelectItem value="enterprise">Enterprise</SelectItem>
              <SelectItem value="churned">Churned</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterTag} onValueChange={setFilterTag}>
            <SelectTrigger sx={{ width: 160 }}>
              <SelectValue placeholder="Tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tags</SelectItem>
              {AVAILABLE_TAGS.map(tag => (
                <SelectItem key={tag} value={tag}>{tag}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>

        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Tenant List */}
          <Card sx={{ gridColumn: { md: 'span 1' } }}>
            <CardHeader>
              <CardTitle>Tenants ({filteredData?.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: '600px', overflowY: 'auto' }}>
                {filteredData?.map((tenant) => (
                  <div
                    key={tenant.tenant_id}
                    className={`p-3 border rounded-lg cursor-pointer hover:bg-gray-50 ${
                      selectedTenant?.tenant_id === tenant.tenant_id ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => selectTenant(tenant)} role="button" tabIndex={0} onKeyDown={onActivate(() => { selectTenant(tenant) })}>
                    <Box sx={{ fontWeight: 500 }}>{tenant.tenant_name}</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                      <Badge variant={getStatusColor(tenant.status)}>
                        {tenant.status}
                      </Badge>
                      {tenant.tags.slice(0, 2).map(tag => (
                        <Badge key={tag} variant="secondary" sx={{ fontSize: '0.75rem' }}>{tag}</Badge>
                      ))}
                    </Box>
                    {tenant.notes.length > 0 && (
                      <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        {tenant.notes.length} note(s)
                      </Box>
                    )}
                  </div>
                ))}
              </Box>
            </CardContent>
          </Card>

          {/* Tenant Details */}
          <Card sx={{ gridColumn: { md: 'span 2' } }}>
            <CardHeader>
              <CardTitle>
                {selectedTenant ? selectedTenant.tenant_name : "Select a tenant"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedTenant ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {/* Status & Tags */}
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Label>Status:</Label>
                      <Select
                        value={selectedTenant.status}
                        onValueChange={(v) => updateStatus(v as TenantCRM["status"])}
                      >
                        <SelectTrigger sx={{ width: 128 }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="lead">Lead</SelectItem>
                          <SelectItem value="prospect">Prospect</SelectItem>
                          <SelectItem value="customer">Customer</SelectItem>
                          <SelectItem value="enterprise">Enterprise</SelectItem>
                          <SelectItem value="churned">Churned</SelectItem>
                        </SelectContent>
                      </Select>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label>Tags:</Label>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {AVAILABLE_TAGS.map(tag => (
                          <Badge
                            key={tag}
                            variant={selectedTenant.tags.includes(tag) ? "default" : "outline"}
                            sx={{ cursor: 'pointer' }}
                            onClick={() => toggleTag(tag)}
                          >
                            {tag}
                          </Badge>
                        ))}
                      </Box>
                    </Box>
                  </Box>

                  {/* Add Note */}
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Add Note:</Label>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Textarea
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        placeholder="Add a note..."
                        rows={2}
                        sx={{ flex: 1 }}
                      />
                      <Tooltip title="Add Note">
                        <IconButton onClick={addNote} color="primary" size="small" aria-label="Add note">
                          <AddIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>

                  {/* Notes History */}
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Notes History:</Label>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: '300px', overflowY: 'auto' }}>
                      {selectedTenant.notes.length === 0 ? (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No notes yet</Box>
                      ) : (
                        selectedTenant.notes.map((note) => (
                          <Box key={note.id} sx={{ p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                            <Box component="p" sx={{ fontSize: '0.875rem' }}>{note.content}</Box>
                            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                              {note.author} • {formatDistanceToNow(new Date(note.created_at), { addSuffix: true })}
                            </Box>
                          </Box>
                        ))
                      )}
                    </Box>
                  </Box>
                </Box>
              ) : (
                <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                  Select a tenant to view and edit details
                </Box>
              )}
            </CardContent>
          </Card>
        </Box>
      </Box>
    </DashboardLayout>
  );
}
