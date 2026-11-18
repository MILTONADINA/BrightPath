/**
 * Rich-text editor limited to the forum allowlist (bold, italic, bulleted and
 * numbered lists, line breaks). The toolbar is keyboard operable (Tab into
 * it, arrow keys between buttons) and every button is labelled. A visible
 * counter shows the serialized size against the provisional bound, and the
 * preview renders through the same ForumRichText readers use.
 */
import { useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import FormatListNumberedIcon from "@mui/icons-material/FormatListNumbered";
import { ForumRichText } from "./ForumRichText";
import {
  FORUM_RICH_TEXT_LIMITS,
  checkForumDoc,
  forumDocBytes,
  textToForumDoc,
  type RichTextNode,
} from "./richTextDoc";

type Tool = { key: string; label: string; icon: ReactElement; apply: (sel: string) => string };

const TOOLS: Tool[] = [
  { key: "bold", label: "Bold", icon: <FormatBoldIcon fontSize="small" />, apply: (s) => `**${s || "bold text"}**` },
  { key: "italic", label: "Italic", icon: <FormatItalicIcon fontSize="small" />, apply: (s) => `_${s || "italic text"}_` },
  {
    key: "bullets",
    label: "Bulleted list",
    icon: <FormatListBulletedIcon fontSize="small" />,
    apply: (s) => (s || "item").split("\n").map((l) => `- ${l}`).join("\n"),
  },
  {
    key: "numbers",
    label: "Numbered list",
    icon: <FormatListNumberedIcon fontSize="small" />,
    apply: (s) => (s || "item").split("\n").map((l, i) => `${i + 1}. ${l}`).join("\n"),
  },
];

export interface RichTextEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** The document the editor's text produces, plus its early client check. */
export function useForumDoc(value: string): { doc: RichTextNode; bytes: number; problem: string | null } {
  return useMemo(() => {
    const doc = textToForumDoc(value);
    const check = checkForumDoc(doc);
    return { doc, bytes: forumDocBytes(doc), problem: check.ok ? null : check.reason };
  }, [value]);
}

export function RichTextEditor({ id, label, value, onChange, disabled }: RichTextEditorProps) {
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [preview, setPreview] = useState(false);
  const { doc, bytes } = useForumDoc(value);
  const over = bytes > FORUM_RICH_TEXT_LIMITS.maxBytes;

  const applyTool = (tool: Tool) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + tool.apply(value.slice(start, end)) + value.slice(end));
    el?.focus();
  };

  const onToolbarKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const buttons = Array.from(toolbarRef.current?.querySelectorAll("button") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    e.preventDefault();
    const next = (index + (e.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Box
        ref={toolbarRef}
        role="toolbar"
        aria-label={`${label} formatting`}
        aria-controls={id}
        onKeyDown={onToolbarKey}
        sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}
      >
        {TOOLS.map((tool) => (
          <Button
            key={tool.key}
            size="small"
            variant="outlined"
            aria-label={tool.label}
            title={tool.label}
            disabled={disabled}
            onClick={() => applyTool(tool)}
            sx={{ minWidth: 48, minHeight: 48 }}
          >
            {tool.icon}
          </Button>
        ))}
        <Button
          size="small"
          aria-pressed={preview}
          onClick={() => setPreview((p) => !p)}
          sx={{ minHeight: 48 }}
        >
          {preview ? "Edit" : "Preview"}
        </Button>
      </Box>
      {preview ? (
        <Paper variant="outlined" sx={{ p: 2, minHeight: 96 }}>
          <ForumRichText doc={doc} label={`${label} preview`} />
        </Paper>
      ) : (
        <TextField
          id={id}
          label={label}
          multiline
          minRows={4}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          inputRef={inputRef}
          helperText="Use **bold**, _italic_, lines starting with - or 1. for lists. Links are not supported."
        />
      )}
      <Typography
        variant="caption"
        color={over ? "error" : "text.secondary"}
        data-testid="forum-size-counter"
        aria-live="polite"
      >
        {bytes.toLocaleString()} of {FORUM_RICH_TEXT_LIMITS.maxBytes.toLocaleString()} bytes used
      </Typography>
    </Box>
  );
}
