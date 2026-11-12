/**
 * Forum Detail
 * Displays a single LMS discussion forum's posts and lets users reply.
 * Wired to the real backend: GET/POST /lms/forums/:forumId/posts.
 */

import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ForumIcon from "@mui/icons-material/Forum";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import { format } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { LmsOfflineBanner } from "@/components/lms-offline/LmsOfflineBanner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useForumPosts,
  useCreateForumPost,
  useDiscussionForums,
} from "@/hooks/queries/useLMS";

export default function ForumDetail() {
  const { forumId } = useParams<{ forumId: string }>();
  const navigate = useNavigate();
  const [content, setContent] = useState("");

  const { data: forums } = useDiscussionForums({});
  const forum = forums?.find((f) => f.id === forumId);

  // Forums are not yet built on the backend (no forum tables / controllers —
  // needs an owner-gated DB migration). Keep the thread UI visible but block the
  // reply mutation so a click can never fire the 404 post-reply request.
  const forumsUnavailable = true;

  // Gate the posts read while forums are unavailable: passing an empty id
  // disables the query (enabled: !!forumId), so it never 404s and the
  // "Coming soon" thread UI renders instead of the error state.
  const { data: posts, isLoading, error } = useForumPosts(
    forumsUnavailable ? "" : forumId ?? ""
  );
  const createPost = useCreateForumPost();

  const handlePost = () => {
    if (forumsUnavailable || !forumId || !content.trim()) return;
    createPost.mutate(
      { forumId, input: { content: content.trim() } },
      { onSuccess: () => setContent("") }
    );
  };

  if (!forumId) {
    return (
      <ErrorState
        title="Forum not found"
        message="No forum was specified."
      />
    );
  }

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "400px" }}>
        <CircularProgress size={32} sx={{ color: "primary.main" }} />
      </Box>
    );
  }

  if (error && !forumsUnavailable) {
    return (
      <>
        <LmsOfflineBanner />
        <ErrorState
          error={error}
          title="Failed to load forum"
          message="Please try again or contact support."
        />
      </>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <LmsOfflineBanner />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Button variant="ghost" size="sm" onClick={() => { void navigate("/lms/forums"); /* navigate result is handled by the router */ }} aria-label="Back to forums">
          <ArrowBackIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
          Back
        </Button>
        {forum?.is_locked && <Badge variant="secondary">Locked</Badge>}
      </Box>

      <PageHeader
        title={forum?.title ?? "Discussion Forum"}
        description={forum?.description ?? "Course discussion thread"}
      />

      <Alert severity="info">
        <AlertTitle>Coming soon</AlertTitle>
        Discussion replies are not yet available. Posting to forums will be
        enabled in an upcoming release.
      </Alert>

      {/* Compose */}
      {!forum?.is_locked && (
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: "1rem" }}>Add a reply</CardTitle>
          </CardHeader>
          <CardContent sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Textarea
              placeholder="Write your reply…"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              disabled={forumsUnavailable}
            />
            <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
              <Button onClick={handlePost} disabled={forumsUnavailable || createPost.isPending || !content.trim()}>
                {createPost.isPending ? "Posting…" : "Post Reply"}
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Posts */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {posts && posts.length > 0 ? (
          posts.map((post) => (
            <Card key={post.id}>
              <CardContent sx={{ pt: 2 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, color: "text.secondary", fontSize: "0.875rem" }}>
                  <PersonIcon sx={{ height: 16, width: 16 }} />
                  <span>{post.author_id?.slice(0, 8) ?? "Unknown"}</span>
                  <span>·</span>
                  <span>{format(new Date(post.created_at), "MMM d, yyyy HH:mm")}</span>
                  {post.is_pinned && <Badge variant="outline">Pinned</Badge>}
                </Box>
                <Box component="p" sx={{ whiteSpace: "pre-wrap" }}>{post.content}</Box>
              </CardContent>
            </Card>
          ))
        ) : (
          <Box sx={{ textAlign: "center", py: 6, color: "text.secondary" }}>
            <ForumIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.2 }} />
            <p>No replies yet. Be the first to post.</p>
          </Box>
        )}
      </Box>
    </Box>
  );
}
