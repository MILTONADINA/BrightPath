/**
 * Local template preview helper for the onboarding TemplatesStep.
 *
 * During onboarding no recipient/contact context exists yet and templates are
 * not even persisted, so there is nothing real to send. Instead of faking a
 * "message sent" toast, we render the template locally with representative
 * sample values so the user can see how it will look — without ever claiming a
 * message was delivered to their phone/inbox.
 */

/** Representative sample values for every variable used by the default templates. */
export const SAMPLE_VALUES: Record<string, string> = {
  guardian_name: "Jane Mwangi",
  student_name: "Amani Mwangi",
  amount: "KES 12,500",
  due_date: "30 June 2026",
  school_paybill: "400200",
  school_name: "Brightside Academy",
  admission_number: "ADM-001",
  assessment_name: "Term 1 Mid-Term Exam",
  date: "23 June 2026",
};

/**
 * Substitute `{{variable}}` placeholders with sample values. Unknown variables
 * are left visible as `[variable]` so the author can spot typos.
 */
export function renderTemplatePreview(template: string): string {
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_match, name: string) => {
    const key = name.trim();
    return SAMPLE_VALUES[key] ?? `[${key}]`;
  });
}
