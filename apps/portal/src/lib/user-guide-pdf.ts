type GuideSection = {
  title: string;
  lines: readonly string[];
};

export const USER_GUIDE_SECTIONS: readonly GuideSection[] = [
  {
    title: "Choose the right surface",
    lines: [
      "Use the web portal for school setup, billing, users, configuration, reports, and platform administration.",
      "Use the native iOS or Android app for daily phone-first work such as attendance, grades, messaging, timetables, and approvals.",
      "The portal PWA is a fallback when the native app is unavailable; it is not a substitute for the native mobile experience.",
    ],
  },
  {
    title: "Connectivity and offline work",
    lines: [
      "Daily mobile workflows are designed to queue supported changes while offline and synchronize them when connectivity returns.",
      "Keep the app open until queued work is acknowledged, and review any conflict or failed-sync notice before assuming the change reached the school record.",
    ],
  },
  {
    title: "Privacy and access",
    lines: [
      "Use only your own account and device lock. Never share passwords, passkeys, verification codes, or exported student records.",
      "Your assigned role controls what you can see and change. Ask an administrator when a required workflow is unavailable instead of using another person's account.",
    ],
  },
  {
    title: "Payments and records",
    lines: [
      "Confirm the student, invoice, currency, amount, and payment destination before submitting a payment or reconciliation.",
      "A pending or failed status is not a receipt. Use the recorded BrightPath status and reference when following up with the school.",
    ],
  },
  {
    title: "Getting help",
    lines: [
      "Record the time, workflow, and visible error message when reporting a problem; do not include passwords, secret keys, or full payment credentials.",
      "For urgent data or access concerns, stop the affected workflow and contact the institution administrator or designated support owner.",
    ],
  },
] as const;

export async function downloadUserGuidePdf(now = new Date()): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const document = new jsPDF({ unit: "pt", format: "a4" });
  const pageHeight = document.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = document.internal.pageSize.getWidth() - margin * 2;
  let y = margin;

  const ensureSpace = (height: number) => {
    if (y + height <= pageHeight - margin) return;
    document.addPage();
    y = margin;
  };

  document.setFontSize(20);
  document.text("BrightPath User Guide", margin, y);
  y += 28;
  document.setFontSize(10);
  document.text(`Published ${now.toISOString().slice(0, 10)}`, margin, y);
  y += 28;

  for (const section of USER_GUIDE_SECTIONS) {
    ensureSpace(42);
    document.setFontSize(14);
    document.text(section.title, margin, y);
    y += 20;
    document.setFontSize(10);

    for (const line of section.lines) {
      const wrapped = document.splitTextToSize(`- ${line}`, maxWidth) as string[];
      ensureSpace(wrapped.length * 14 + 8);
      document.text(wrapped, margin, y);
      y += wrapped.length * 14 + 8;
    }
    y += 8;
  }

  document.save(`BrightPath_User_Guide_${now.toISOString().slice(0, 10)}.pdf`);
}
