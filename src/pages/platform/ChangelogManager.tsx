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
import Box from "@mui/material/Box";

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
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Changelog</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Publish release notes to tenants
            </Box>
          </div>
          <Button onClick={handleNew}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Entry
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Entries</CardTitle>
              <HistoryIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{entries?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
              <PublishIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                {entries?.filter(e => e.is_published).length || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drafts</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {entries?.filter(e => !e.is_published).length || 0}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Entries */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {entries?.map((entry) => (
            <Card key={entry.id}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Badge variant="outline" sx={{ fontFamily: 'monospace' }}>{entry.version}</Badge>
                    <CardTitle>{entry.title}</CardTitle>
                    <Badge className={getTypeColor(entry.type)}>{entry.type}</Badge>
                    {!entry.is_published && <Badge variant="secondary">Draft</Badge>}
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {!entry.is_published && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => publishMutation.mutate(entry.id)}
                      >
                        <PublishIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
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
                        <DeleteIcon fontSize="small" sx={{ color: 'error.main' }} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Box>
                <CardDescription>
                  {entry.published_at
                    ? `Published ${format(new Date(entry.published_at), "MMM d, yyyy")}`
                    : `Created ${format(new Date(entry.created_at), "MMM d, yyyy")}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: '0.875rem', color: 'text.secondary' }}>{entry.content}</Box>
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent sx={{ maxWidth: '2xl' }}>
            <DialogHeader>
              <DialogTitle>{editing?.id.startsWith("cl-") ? "New" : "Edit"} Changelog Entry</DialogTitle>
            </DialogHeader>
            {editing && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Version</Label>
                    <Input
                      value={editing.version}
                      onChange={(e) => setEditing({ ...editing, version: e.target.value })}
                      placeholder="2.5.0"
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Title</Label>
                  <Input
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    placeholder="What's new in this release"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Content</Label>
                  <Textarea
                    value={editing.content}
                    onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                    placeholder="• New feature description&#10;• Another feature"
                    rows={8}
                  />
                </Box>
              </Box>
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
      </Box>
    </DashboardLayout>
  );
}
