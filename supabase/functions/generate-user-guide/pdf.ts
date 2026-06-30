// Minimal, dependency-free PDF generator for the user-guide edge function.
//
// Why this exists: the function used to return a JSON markdown envelope, but the
// only caller (apps/portal/.../UserGuideSection.tsx) wraps the response in
// `new Blob([data], { type: "application/pdf" })` and downloads it as a `.pdf`.
// A parsed JSON object stringifies to the literal `[object Object]`, so the
// "Download PDF User Guide" button produced a corrupt, unopenable file. We now
// emit real PDF bytes instead.
//
// The output is ASCII-only on purpose: that guarantees string length === byte
// length, so the xref byte offsets below can be computed from string offsets.

const PAGE_WIDTH = 612; // US Letter, points
const PAGE_HEIGHT = 792;
const MARGIN = 72;
const FONT_SIZE = 11;
const LEADING = 16;
const MAX_CHARS_PER_LINE = 88;
const LINES_PER_PAGE = Math.floor((PAGE_HEIGHT - 2 * MARGIN) / LEADING); // 40

/** Escape a line for a PDF literal string, keeping printable ASCII only. */
function escapePdfText(s: string): string {
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0;
    if (code === 0x28) out += "\\("; // (
    else if (code === 0x29) out += "\\)"; // )
    else if (code === 0x5c) out += "\\\\"; // backslash
    else if (code >= 0x20 && code <= 0x7e) out += ch; // printable ASCII
    else if (code > 0x7e) out += "?"; // map non-ASCII (accents, emoji) to '?'
    // drop control chars
  }
  return out;
}

/** Wrap plain text into lines that fit the printable page width. */
export function wrapLines(text: string, maxChars = MAX_CHARS_PER_LINE): string[] {
  const out: string[] = [];
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.replace(/\t/g, "    ").replace(/\s+$/, "");
    if (line.length <= maxChars) {
      out.push(line);
      continue;
    }
    let cur = "";
    for (const word of line.split(" ")) {
      if (cur === "") cur = word;
      else if ((cur + " " + word).length <= maxChars) cur += " " + word;
      else {
        out.push(cur);
        cur = word;
      }
      while (cur.length > maxChars) {
        out.push(cur.slice(0, maxChars));
        cur = cur.slice(maxChars);
      }
    }
    out.push(cur);
  }
  return out;
}

function buildContentStream(lines: string[]): string {
  const startY = PAGE_HEIGHT - MARGIN;
  let s = `BT\n/F1 ${FONT_SIZE} Tf\n${LEADING} TL\n${MARGIN} ${startY} Td\n`;
  for (const line of lines) s += `(${escapePdfText(line)}) Tj\nT*\n`;
  s += "ET";
  return s;
}

/** Render plain text (markdown is fine) into valid multi-page PDF bytes. */
export function buildPdf(text: string): Uint8Array {
  const allLines = wrapLines(text);
  const pages: string[][] = [];
  for (let i = 0; i < allLines.length; i += LINES_PER_PAGE) {
    pages.push(allLines.slice(i, i + LINES_PER_PAGE));
  }
  if (pages.length === 0) pages.push([""]);

  // Object layout: 1 Catalog, 2 Pages, 3 Font, then per page: Page + Content.
  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  const kids = pages.map((_, p) => `${4 + p * 2} 0 R`).join(" ");
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  for (let p = 0; p < pages.length; p++) {
    const contentObjNum = 5 + p * 2;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjNum} 0 R >>`,
    );
    const stream = buildContentStream(pages[p]);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  const count = objects.length + 1;
  pdf += `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${off.toString().padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}
