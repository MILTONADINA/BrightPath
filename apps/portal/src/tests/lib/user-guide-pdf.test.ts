import { beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => {
  const document = {
    internal: {
      pageSize: {
        getHeight: vi.fn(() => 842),
        getWidth: vi.fn(() => 595),
      },
    },
    addPage: vi.fn(),
    setFontSize: vi.fn(),
    splitTextToSize: vi.fn((text: string) => [text]),
    text: vi.fn(),
    save: vi.fn(),
  };
  function JsPdfMock() {
    return document;
  }
  return { document, jsPDF: vi.fn(JsPdfMock) };
});

vi.mock("jspdf", () => ({ jsPDF: harness.jsPDF }));

import {
  downloadUserGuidePdf,
  USER_GUIDE_SECTIONS,
} from "@/lib/user-guide-pdf";

describe("user guide PDF", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders version-controlled guidance and saves a dated PDF", async () => {
    await downloadUserGuidePdf(new Date("2026-09-04T12:00:00.000Z"));

    expect(harness.jsPDF).toHaveBeenCalledWith({ unit: "pt", format: "a4" });
    expect(harness.document.text).toHaveBeenCalledWith(
      "BrightPath User Guide",
      48,
      48,
    );
    for (const section of USER_GUIDE_SECTIONS) {
      expect(harness.document.text).toHaveBeenCalledWith(
        section.title,
        48,
        expect.any(Number),
      );
    }
    expect(harness.document.save).toHaveBeenCalledWith(
      "BrightPath_User_Guide_2026-09-04.pdf",
    );
  });
});
