/**
 * Create a draft forum on exactly one anchor (FR-001). Only a class anchor is
 * offered: the server refuses course-offering anchors until offerings carry a
 * leaf school (O-68-OFFERING-SCHOOL), so that choice is shown disabled. A new
 * forum is always a draft; the dialog says so.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import MenuItem from "@mui/material/MenuItem";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useClasses } from "@/hooks/queries/useClasses";
import { useCreateLmsForum, useForumIntent } from "@/hooks/queries/useLmsForumModel";
import { forumErrorMessage } from "./forumErrors";

export interface CreateForumDialogProps {
  open: boolean;
  onClose: () => void;
}

export function CreateForumDialog({ open, onClose }: CreateForumDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [classId, setClassId] = useState("");
  const [intentId, resetIntent] = useForumIntent();
  const create = useCreateLmsForum();
  const classes = useClasses();

  const close = () => {
    setTitle("");
    setDescription("");
    setClassId("");
    create.reset();
    onClose();
  };

  const submit = () => {
    if (!title.trim() || !classId) return;
    create.mutate(
      { input: { title: title.trim(), description: description.trim(), class_id: classId }, intentId },
      {
        onSuccess: () => {
          resetIntent();
          close();
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="create-forum-title" fullWidth maxWidth="sm">
      <DialogTitle id="create-forum-title">Create a forum</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
        <Typography variant="body2" color="text.secondary">
          New forums start as drafts. They stay hidden from participants until they are
          reviewed and published.
        </Typography>
        <TextField
          label="Forum title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        <TextField
          label="Description"
          multiline
          minRows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 5000 } }}
        />
        <FormControl>
          <FormLabel id="forum-anchor-label">Forum belongs to</FormLabel>
          <RadioGroup aria-labelledby="forum-anchor-label" value="class" row>
            <FormControlLabel value="class" control={<Radio />} label="A class" />
            <FormControlLabel
              value="course_offering"
              control={<Radio />}
              label="A course offering"
              disabled
            />
          </RadioGroup>
          <FormHelperText>Course-offering forums are not available yet.</FormHelperText>
        </FormControl>
        <TextField
          select
          label="Class"
          required
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          disabled={classes.isLoading}
          helperText={classes.error ? "Classes could not be loaded." : undefined}
        >
          {(classes.data ?? []).map((c) => (
            <MenuItem key={c.id} value={c.id}>
              {c.name}
            </MenuItem>
          ))}
        </TextField>
        {create.error && (
          <Alert severity="error" role="alert">
            {forumErrorMessage(create.error)}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Cancel</Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={!title.trim() || !classId || create.isPending}
        >
          {create.isPending ? "Creating…" : "Create draft"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
