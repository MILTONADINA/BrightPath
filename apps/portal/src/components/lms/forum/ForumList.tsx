/**
 * Forum list (spec 68 Screen Requirements): loading skeleton, empty text,
 * error Alert, a "Draft" chip on pre-active forums (which the server returns
 * only to their author and reviewers), and an activation action shown only
 * when the server says the caller holds the capability.
 */
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import type {
  ForumLifecycleAction,
  LmsForumItem,
} from "@/hooks/queries/useLmsForumModel";

/** The activation step the caller may take now, if any (server flags only). */
export function activationActionFor(
  forum: LmsForumItem,
): { action: ForumLifecycleAction; label: string } | null {
  const caps = forum.capabilities;
  if (!caps) return null;
  if (forum.lifecycle_state === "draft" && caps.can_review) {
    return { action: "review", label: "Mark as reviewed" };
  }
  if (forum.lifecycle_state === "reviewed" && caps.can_publish) {
    return { action: "publish", label: "Publish" };
  }
  return null;
}

export const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  reviewed: "Draft",
  active: "Active",
  suspended: "Suspended",
  closed: "Closed",
  superseded: "Superseded",
};

export interface ForumListProps {
  forums: LmsForumItem[] | undefined;
  isLoading: boolean;
  error: unknown;
  onOpen: (forum: LmsForumItem) => void;
  onActivate: (forum: LmsForumItem, action: ForumLifecycleAction) => void;
}

export function ForumList({ forums, isLoading, error, onOpen, onActivate }: ForumListProps) {
  if (isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading forums" data-testid="forum-list-loading">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} variant="rounded" height={96} sx={{ mb: 2 }} />
        ))}
      </Box>
    );
  }
  if (error) {
    return (
      <Alert severity="error" role="alert">
        Forums could not be loaded. Check your connection and try again.
      </Alert>
    );
  }
  if (!forums || forums.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
        No forums yet.
      </Typography>
    );
  }
  return (
    <Box
      component="ul"
      aria-label="Forums"
      sx={{
        listStyle: "none",
        p: 0,
        m: 0,
        display: "grid",
        gap: 2,
        gridTemplateColumns: { md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" },
      }}
    >
      {forums.map((forum) => {
        const preActive = forum.lifecycle_state === "draft" || forum.lifecycle_state === "reviewed";
        const activation = activationActionFor(forum);
        return (
          <Card component="li" key={forum.id} variant="outlined">
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, flexWrap: "wrap" }}>
                <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                  {forum.title}
                </Typography>
                {preActive ? (
                  <Chip size="small" color="warning" label="Draft" />
                ) : (
                  forum.lifecycle_state !== "active" && (
                    <Chip size="small" label={STATE_LABEL[forum.lifecycle_state] ?? "Unavailable"} />
                  )
                )}
                {forum.lifecycle_state === "reviewed" && (
                  <Chip size="small" variant="outlined" label="Reviewed" />
                )}
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                {forum.description || "No description"}
              </Typography>
            </CardContent>
            <CardActions>
              <Button size="small" onClick={() => onOpen(forum)} aria-label={`Open forum ${forum.title}`}>
                Open
              </Button>
              {activation && (
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => onActivate(forum, activation.action)}
                >
                  {activation.label}
                </Button>
              )}
            </CardActions>
          </Card>
        );
      })}
    </Box>
  );
}
