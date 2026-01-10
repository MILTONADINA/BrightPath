/**
 * Tenant Notes / CRM
 * Platform Admin - Internal notes, tags, and custom fields per tenant
 */

import { useState } from "react";
import { IconButton, Tooltip } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import { useTenantCRMData, useSaveTenantCRM } from "@/hooks/usePlatformSettings";
import type { TenantCRM } from "@/lib/api/platform";
import { useTranslation } from "react-i18next";

const AVAILABLE_TAGS = ["high-value", "needs-attention", "upsell-opportunity", "at-risk", "trial", "partner", "vip"];

export default function TenantNotesCRM() {
  const { t } = useTranslation('pages');
  const [selectedTenant, setSelectedTenant] = useState<TenantCRM | null>(null);
  const [newNote, setNewNote] = useState("");
  const [filterTag, setFilterTag] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const { data: crmData, isLoading, error: crmDataError } = useTenantCRMData();
  const saveMutation = useSaveTenantCRM();

  const addNote = () => {
    if (!selectedTenant || !newNote.trim()) return;

    const note = {
      id: `note-${Date.now()}`,
      content: newNote,
      author: "Admin",
      created_at: new Date().toISOString(),
    };

    const updated = {
      ...selectedTenant,
      notes: [note, ...selectedTenant.notes],
      last_contact_at: new Date().toISOString(),
    };

    saveMutation.mutate(updated);
    setSelectedTenant(updated);
    setNewNote("");
  };

  const toggleTag = (tenant: TenantCRM, tag: string) => {
    const tags = tenant.tags.includes(tag)
      ? tenant.tags.filter(t => t !== tag)
      : [...tenant.tags, tag];
    
    const updated = { ...tenant, tags };
    saveMutation.mutate(updated);
  };

  const updateStatus = (tenant: TenantCRM, status: TenantCRM["status"]) => {
    const updated = { ...tenant, status };
    saveMutation.mutate(updated);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "lead": return "bg-gray-100 text-gray-800";
      case "prospect": return "bg-blue-100 text-blue-800";
      case "customer": return "bg-green-100 text-green-800";
      case "enterprise": return "bg-purple-100 text-purple-800";
      case "churned": return "bg-red-100 text-red-800";
      default: return "";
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
        <div>
          <h1 className="text-3xl font-bold">Tenant CRM</h1>
          <p className="text-muted-foreground">
            Track notes, tags, and relationships with tenants
          </p>
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40">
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
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tags</SelectItem>
              {AVAILABLE_TAGS.map(tag => (
                <SelectItem key={tag} value={tag}>{tag}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Tenant List */}
          <Card className="md:col-span-1">
            <CardHeader>
              <CardTitle>Tenants ({filteredData?.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {filteredData?.map((tenant) => (
                  <div
                    key={tenant.tenant_id}
                    className={`p-3 border rounded-lg cursor-pointer hover:bg-gray-50 ${
                      selectedTenant?.tenant_id === tenant.tenant_id ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => setSelectedTenant(tenant)}
                  >
                    <div className="font-medium">{tenant.tenant_name}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge className={getStatusColor(tenant.status)} variant="outline">
                        {tenant.status}
                      </Badge>
                      {tenant.tags.slice(0, 2).map(tag => (
                        <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                      ))}
                    </div>
                    {tenant.notes.length > 0 && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {tenant.notes.length} note(s)
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Tenant Details */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>
                {selectedTenant ? selectedTenant.tenant_name : "Select a tenant"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedTenant ? (
                <div className="space-y-6">
                  {/* Status & Tags */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <Label>Status:</Label>
                      <Select
                        value={selectedTenant.status}
                        onValueChange={(v) => updateStatus(selectedTenant, v as TenantCRM["status"])}
                      >
                        <SelectTrigger className="w-32">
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
                    </div>

                    <div className="space-y-2">
                      <Label>Tags:</Label>
                      <div className="flex flex-wrap gap-2">
                        {AVAILABLE_TAGS.map(tag => (
                          <Badge
                            key={tag}
                            variant={selectedTenant.tags.includes(tag) ? "default" : "outline"}
                            className="cursor-pointer"
                            onClick={() => toggleTag(selectedTenant, tag)}
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Add Note */}
                  <div className="space-y-2">
                    <Label>Add Note:</Label>
                    <div className="flex gap-2">
                      <Textarea
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        placeholder="Add a note..."
                        rows={2}
                        className="flex-1"
                      />
                      <Tooltip title="Add Note">
                        <IconButton onClick={addNote} color="primary" size="small">
                          <AddIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </div>
                  </div>

                  {/* Notes History */}
                  <div className="space-y-2">
                    <Label>Notes History:</Label>
                    <div className="space-y-2 max-h-[300px] overflow-y-auto">
                      {selectedTenant.notes.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No notes yet</p>
                      ) : (
                        selectedTenant.notes.map((note) => (
                          <div key={note.id} className="p-3 bg-gray-50 rounded-lg">
                            <p className="text-sm">{note.content}</p>
                            <div className="text-xs text-muted-foreground mt-1">
                              {note.author} • {formatDistanceToNow(new Date(note.created_at), { addSuffix: true })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  Select a tenant to view and edit details
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
