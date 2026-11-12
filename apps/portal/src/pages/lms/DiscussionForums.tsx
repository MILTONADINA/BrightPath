/**
 * Discussion Forums
 * LMS discussion forums for course discussions
 */

import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import ForumIcon from "@mui/icons-material/Forum";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDiscussionForums, useCreateForum } from "@/hooks/queries/useLMS";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { LmsOfflineBanner } from "@/components/lms-offline/LmsOfflineBanner";

import Box from "@mui/material/Box";

export default function DiscussionForums() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    course_id: "",
    is_locked: false,
  });

  // Discussion forums are not yet built on the backend (no forum tables /
  // controllers — needs an owner-gated DB migration). Keep the UI visible but
  // inert so a click can never fire the 404 create-forum mutation.
  const forumsUnavailable = true;

  // Skip the read while forums are unbuilt: GET /lms/forums 404s, which would
  // otherwise trip the `error` guard and hide the intended 'Coming soon' UI.
  const { data: forums, isLoading, error } = useDiscussionForums({}, { enabled: !forumsUnavailable });
  const createMutation = useCreateForum();

  const filteredForums = forums?.filter(
    (forum) =>
      forum.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      forum.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = () => {
    if (forumsUnavailable || !formData.title) {
      return;
    }

    createMutation.mutate({
      title: formData.title,
      description: formData.description,
      course_id: formData.course_id || undefined,
      is_locked: formData.is_locked,
    } as Parameters<typeof createMutation.mutate>[0]);

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      course_id: "",
      is_locked: false,
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <LmsOfflineBanner />
      <PageHeader
        title="Discussion Forums"
        description="Engage in course discussions and collaborate with peers"
      />

      <Alert severity="info">
        <AlertTitle>Coming soon</AlertTitle>
        Discussion forums are not yet available. Creating forums and posting
        replies will be enabled in an upcoming release.
      </Alert>

      {/* Summary Stats */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Forums</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{forums?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Active</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {forums?.filter((f) => !f.is_locked).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Locked</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>
              {forums?.filter((f) => f.is_locked).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search forums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsCreateDialogOpen(true)} disabled={forumsUnavailable}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Forum
        </Button>
      </Box>

      {/* Forums Grid */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
        {filteredForums && filteredForums.length > 0 ? (
          filteredForums.map((forum) => (
            <Card
              key={forum.id}
              sx={{ cursor: 'pointer', transition: 'box-shadow 150ms', '&:hover': { boxShadow: 3 } }}
              onClick={() => { void navigate(`/lms/forums/${forum.id}`); /* navigate result is handled by the router */ }} role="button" tabIndex={0} onKeyDown={onActivate(() => { void navigate(`/lms/forums/${forum.id}`); /* navigate result is handled by the router */ })}>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ForumIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                    <CardTitle sx={{ fontSize: '1rem' }}>{forum.title}</CardTitle>
                  </Box>
                  {forum.is_locked && (
                    <Badge variant="secondary">Locked</Badge>
                  )}
                </Box>
                <CardDescription sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {forum.description || "No description"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', color: 'text.secondary' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <ChatBubbleIcon sx={{ height: 16, width: 16 }} />
                    <span>{forum.post_count || 0} posts</span>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <PersonIcon sx={{ height: 16, width: 16 }} />
                    <span>{forum.participant_count || 0}</span>
                  </Box>
                </Box>
                {forum.last_post_at && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                    Last activity: {format(new Date(forum.last_post_at), "MMM d, yyyy")}
                  </Box>
                )}
              </CardContent>
            </Card>
          ))
        ) : (
          <Box sx={{ gridColumn: '1 / -1', textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <ForumIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No discussion forums yet</p>
            <Button
              variant="outline"
              sx={{ mt: 2 }}
              onClick={() => setIsCreateDialogOpen(true)}
              disabled={forumsUnavailable}
            >
              Create first forum
            </Button>
          </Box>
        )}
      </Box>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Create Discussion Forum</DialogTitle>
            <DialogDescription>
              Start a new discussion topic for your course
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Forum Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Week 1 Discussion"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What should participants discuss?"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="course">Associated Course (Optional)</Label>
              <Select
                value={formData.course_id}
                onValueChange={(value) => setFormData({ ...formData, course_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a course" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">General Forum</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={forumsUnavailable || createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Forum"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
