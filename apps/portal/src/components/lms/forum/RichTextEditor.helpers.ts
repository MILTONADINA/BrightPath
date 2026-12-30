import { useMemo } from "react";
import { checkForumDoc, forumDocBytes, textToForumDoc, type RichTextNode } from "./richTextDoc";

/** The document the editor's text produces, plus its early client check. */
export function useForumDoc(value: string): { doc: RichTextNode; bytes: number; problem: string | null } {
  return useMemo(() => {
    const doc = textToForumDoc(value);
    const check = checkForumDoc(doc);
    return { doc, bytes: forumDocBytes(doc), problem: check.ok ? null : check.reason };
  }, [value]);
}
