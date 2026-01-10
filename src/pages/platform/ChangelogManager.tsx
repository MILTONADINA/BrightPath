/**
 * Changelog Manager
 * Platform Admin - Publish release notes to tenants
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import HistoryIcon from "@mui/icons-material/History";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PublishIcon from "@mui/icons-material/Publish";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/DashboardLayout";
import { format } from "date-fns";
import {
  useChangelogEntries,
  useSaveChangelogEntry,
  useDeleteChangelogEntry,
  usePublishChangelogEntry,
  type ChangelogEntry,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";

export default function ChangelogManager() {
  const { t } = useTranslation('pages');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ChangelogEntry | null>(null);

  const { data: entries, isLoading, error: entriesError } = useChangelogEntries();
  const saveMutation = useSaveChangelogEntry();
  const deleteMutation = useDeleteChangelogEntry();
  const publishMutation = usePublishChangelogEntry();

  const handleNew = () => {
    setEditing({
      id: `cl-${Date.now()}`,
      version: "",
      title: "",
      content: "",
      type: "feature",
      is_published: false,
      created_at: new Date().toISOString(),
    });
    setDialogOpen(true);
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "feature": return "bg-green-100 text-green-800";
      case "improvement": return "bg-blue-100 text-blue-800";
      case "bugfix": return "bg-yellow-100 text-yellow-800";
      case "security": return "bg-red-100 text-red-800";
      default: return "";
    }
  };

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
            <h1 className="text-3xl font-bold">Changelog</h1>
            <p className="text-muted-foreground">
              Publish release notes to tenants
            </p>
          </div>
          <Button onClick={handleNew}>
            <AddIcon className="h-4 w-4 mr-2" />
            New Entry
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Entries</CardTitle>
              <HistoryIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{entries?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Published</CardTitle>
              <PublishIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {entries?.filter(e => e.is_published).length || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Drafts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {entries?.filter(e => !e.is_published).length || 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Entries */}
        <div className="space-y-4">
          {entries?.map((entry) => (
            <Card key={entry.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="font-mono">{entry.version}</Badge>
                    <CardTitle>{entry.title}</CardTitle>
                    <Badge className={getTypeColor(entry.type)}>{entry.type}</Badge>
                    {!entry.is_published && <Badge variant="secondary">Draft</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    {!entry.is_published && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => publishMutation.mutate(entry.id)}
                      >
                        <PublishIcon className="h-4 w-4 mr-1" />
                        Publish
                      </Button>
                    )}
                    <Tooltip title="Edit Entry">
                      <IconButton
                        size="small"
                        onClick={() => { setEditing(entry); setDialogOpen(true); }}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete Entry">
                      <IconButton
                        size="small"
                        onClick={() => deleteMutation.mutate(entry.id)}
                      >
                        <DeleteIcon fontSize="small" className="text-destructive" />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>
                <CardDescription>
                  {entry.published_at
                    ? `Published ${format(new Date(entry.published_at), "MMM d, yyyy")}`
                    : `Created ${format(new Date(entry.created_at), "MMM d, yyyy")}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap text-sm text-muted-foreground">{entry.content}</pre>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing?.id.startsWith("cl-") ? "New" : "Edit"} Changelog Entry</DialogTitle>
            </DialogHeader>
            {editing && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Version</Label>
                    <Input
                      value={editing.version}
                      onChange={(e) => setEditing({ ...editing, version: e.target.value })}
                      placeholder="2.5.0"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select
                      value={editing.type}
                      onValueChange={(v) => setEditing({ ...editing, type: v as ChangelogEntry["type"] })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="feature">Feature</SelectItem>
                        <SelectItem value="improvement">Improvement</SelectItem>
                        <SelectItem value="bugfix">Bug Fix</SelectItem>
                        <SelectItem value="security">Security</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    placeholder="What's new in this release"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Content</Label>
                  <Textarea
                    value={editing.content}
                    onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                    placeholder="• New feature description&#10;• Another feature"
                    rows={8}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button
                onClick={() => {
                  if (editing) {
                    saveMutation.mutate(editing, {
                      onSuccess: () => {
                        setDialogOpen(false);
                        setEditing(null);
                      },
                    });
                  }
                }}
                disabled={saveMutation.isPending}
              >
                Save Entry
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
