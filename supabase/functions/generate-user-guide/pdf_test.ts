// Regression test for the corrupt "Download PDF User Guide" file.
// The function used to return a JSON markdown envelope; the portal wrapped it in
// `new Blob([data], { type: "application/pdf" })`, producing an unopenable file
// containing the literal text `[object Object]`. buildPdf now emits real,
// spec-valid PDF bytes from the guide text.
//
// Run: deno test supabase/functions/generate-user-guide/pdf_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { buildPdf, wrapLines } from "./pdf.ts";

const decoder = new TextDecoder();

Deno.test("buildPdf: emits a structurally valid PDF (header, body, EOF)", () => {
  const bytes = buildPdf("# Teacher Guide\n\nTake attendance daily.");
  const text = decoder.decode(bytes);
  assert(bytes instanceof Uint8Array);
  assert(text.startsWith("%PDF-1.4"), "must start with a PDF header");
  assert(text.trimEnd().endsWith("%%EOF"), "must end with %%EOF");
  assert(text.includes("/Type /Catalog"), "must contain a document catalog");
  assert(text.includes("xref"), "must contain an xref table");
  assert(text.includes("/Root 1 0 R"), "trailer must reference the catalog");
});

Deno.test("buildPdf: never produces the corrupt [object Object] payload", () => {
  const text = decoder.decode(buildPdf("Hello guide"));
  assert(!text.includes("[object Object]"));
  // The guide text is rendered into a content stream as a PDF literal string.
  assert(text.includes("(Hello guide) Tj"), "guide text must reach the page");
});

Deno.test("buildPdf: escapes PDF-special characters in the guide text", () => {
  const text = decoder.decode(buildPdf("Pay fees (M-Pesa) \\ now"));
  assert(text.includes("Pay fees \\(M-Pesa\\) \\\\ now"));
});

Deno.test("buildPdf: paginates long guides into multiple Page objects", () => {
  const long = Array.from({ length: 120 }, (_, i) => `Line ${i}`).join("\n");
  const text = decoder.decode(buildPdf(long));
  const pageCount = (text.match(/\/Type \/Page\b/g) || []).length;
  assert(pageCount >= 3, `expected >=3 pages, got ${pageCount}`);
  // /Count on the Pages node must match the number of Page objects.
  assert(text.includes(`/Count ${pageCount}`));
});

Deno.test("wrapLines: hard-wraps to the page width and keeps blank lines", () => {
  const wrapped = wrapLines("a".repeat(200) + "\n\nshort", 88);
  for (const line of wrapped) assert(line.length <= 88);
  assertEquals(wrapped.includes(""), true);
  assertEquals(wrapped[wrapped.length - 1], "short");
});
