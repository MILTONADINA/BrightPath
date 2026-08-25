import {
  assertEquals,
  assertNotEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  archiveAttachmentName,
  ArchiveByteBudget,
  assertDeclaredArchiveSize,
  sanitizeArchiveSegment,
  SUBMISSION_ARCHIVE_MAX_BYTES,
  SUBMISSION_ARCHIVE_MAX_FILES,
  SubmissionArchiveTooLargeError,
} from "./archive-layout.ts";

Deno.test("INV-STORAGE-002 normalizes dot, absolute, separator and empty segments", () => {
  for (const unsafe of [".", "..", ""]) {
    const segment = sanitizeArchiveSegment(unsafe);
    assertEquals(segment, "untitled", unsafe);
  }
  assertEquals(sanitizeArchiveSegment("/"), "_");
  assertEquals(sanitizeArchiveSegment("\\"), "_");
  assertEquals(sanitizeArchiveSegment("  ..  "), "_.._");
  assertEquals(sanitizeArchiveSegment("Math / Term 1"), "Math___Term_1");
});

Deno.test("INV-STORAGE-002 gives duplicate and reserved attachment names unique entries", () => {
  const first = archiveAttachmentName({
    id: "file-1",
    file_name: "submission.txt",
  });
  const second = archiveAttachmentName({
    id: "file-2",
    file_name: "submission.txt",
  });
  assertNotEquals(first, second);
  assertNotEquals(first, "submission.txt");
  assertNotEquals(first, "_metadata.json");
});

Deno.test("INV-STORAGE-002 preserves an ordinary filename", () => {
  assertEquals(
    archiveAttachmentName({ id: "file-42", file_name: "essay.pdf" }),
    "file-42_essay.pdf",
  );
});

Deno.test("INV-STORAGE-002 rejects aggregate bytes above the delivery ceiling", () => {
  const budget = new ArchiveByteBudget();
  budget.reserve(SUBMISSION_ARCHIVE_MAX_BYTES);
  assertThrows(
    () => budget.reserve(1),
    SubmissionArchiveTooLargeError,
  );
});

Deno.test("INV-STORAGE-002 rejects excessive zero-byte attachment entries", () => {
  assertThrows(
    () =>
      assertDeclaredArchiveSize(
        Array.from(
          { length: SUBMISSION_ARCHIVE_MAX_FILES + 1 },
          () => ({ file_size: 0 }),
        ),
      ),
    SubmissionArchiveTooLargeError,
  );
});
