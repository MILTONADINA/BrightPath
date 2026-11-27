/**
 * The ONE safe forum renderer, used by readers and by the composer preview.
 * It maps allowlisted nodes to React elements; React escapes every text value,
 * no raw HTML is ever injected into the DOM, and an unknown node type is
 * dropped (not escaped into markup). Depth is capped at the provisional bound.
 */
import { Fragment, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import {
  FORUM_MARK_TYPES,
  FORUM_RICH_TEXT_LIMITS,
  type RichTextNode,
} from "./richTextDoc";

function renderText(node: RichTextNode, key: string): ReactNode {
  if (typeof node.text !== "string" || !node.text) return null;
  let element: ReactNode = node.text;
  for (const mark of node.marks ?? []) {
    if (!FORUM_MARK_TYPES.has(mark.type)) continue;
    element = mark.type === "bold" ? <strong>{element}</strong> : <em>{element}</em>;
  }
  return <Fragment key={key}>{element}</Fragment>;
}

function renderNode(node: RichTextNode, key: string, depth: number): ReactNode {
  if (!node || typeof node !== "object" || depth > FORUM_RICH_TEXT_LIMITS.maxDepth) return null;
  const children = () =>
    (Array.isArray(node.content) ? node.content : []).map((child, i) =>
      renderNode(child, `${key}.${i}`, depth + 1),
    );
  switch (node.type) {
    case "text":
      return renderText(node, key);
    case "hard_break":
      return <br key={key} />;
    case "paragraph":
      return (
        <Typography key={key} component="p" variant="body2" sx={{ mb: 1, overflowWrap: "anywhere" }}>
          {children()}
        </Typography>
      );
    case "bullet_list":
      return (
        <Box key={key} component="ul" sx={{ pl: 3, my: 1 }}>
          {children()}
        </Box>
      );
    case "ordered_list":
      return (
        <Box key={key} component="ol" sx={{ pl: 3, my: 1 }}>
          {children()}
        </Box>
      );
    case "list_item":
      return (
        <Box key={key} component="li">
          {children()}
        </Box>
      );
    default:
      return null;
  }
}

export interface ForumRichTextProps {
  doc: RichTextNode | null | undefined;
  /** Accessible label for the rendered region (e.g. "Preview"). */
  label?: string;
}

export function ForumRichText({ doc, label }: ForumRichTextProps) {
  if (!doc || doc.type !== "doc" || !Array.isArray(doc.content)) return null;
  return (
    <Box
      data-testid="forum-rich-text"
      aria-label={label}
      role={label ? "region" : undefined}
      sx={{ "& p:last-child": { mb: 0 } }}
    >
      {doc.content.map((child, i) => renderNode(child, String(i), 1))}
    </Box>
  );
}
