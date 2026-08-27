/**
 * Course-material view model.
 *
 * `GET /lms/materials/detailed` (LmsMaterialsQueryService.listDetailed) returns
 * `material_type`, `file_size_bytes`, `file_url` and `visibility`. The portal
 * table used to read `file_type`, `file_size`, `file_path` and `is_published`
 * — none of which exist on the payload — so the first real record threw
 * (`fileType.includes` on `undefined`) and every derived cell was wrong.
 *
 * Every backend field is mapped explicitly here, once, so the table renders
 * from a typed shape instead of guessing at property names.
 */
import {
  COURSE_MATERIAL_TYPES,
  type CourseMaterialWithDetails,
  type CourseMaterialType,
} from "@/lib/api/lms";

export const MATERIAL_TYPE_KEYS = COURSE_MATERIAL_TYPES;

export type MaterialTypeKey = CourseMaterialType;

export function isMaterialTypeKey(value: string): value is MaterialTypeKey {
  return (MATERIAL_TYPE_KEYS as readonly string[]).includes(value);
}

export const MATERIAL_TYPE_LABELS: Record<MaterialTypeKey, string> = {
  document: "Document",
  video: "Video",
  audio: "Audio",
  image: "Image",
  link: "Link",
  other: "Other",
};

const TYPE_ICONS: Record<MaterialTypeKey, string> = {
  document: "📄",
  video: "🎬",
  audio: "🎧",
  image: "🖼️",
  link: "🔗",
  other: "📎",
};

const EXTENSION_ICONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\.pdf$/i, "📄"],
  [/\.(docx?|odt|rtf|txt)$/i, "📝"],
  [/\.(pptx?|odp)$/i, "📊"],
  [/\.(xlsx?|csv|ods)$/i, "📊"],
  [/\.(png|jpe?g|gif|webp|svg)$/i, "🖼️"],
];

/**
 * course_materials.visibility is the ONLY published signal in the schema; the
 * publish toggle writes 'students_only' (published) or 'draft'. Anything
 * outside the known published values reads as unpublished rather than being
 * optimistically shown as live.
 */
const PUBLISHED_VISIBILITIES = new Set(["students_only", "public"]);

/** Placeholder for a value the backend genuinely does not carry. */
export const NOT_AVAILABLE = "—";

export function toMaterialTypeKey(raw: string | null | undefined): MaterialTypeKey {
  const value = (raw ?? "").toLowerCase();
  return (MATERIAL_TYPE_KEYS as readonly string[]).includes(value)
    ? (value as MaterialTypeKey)
    : "other";
}

export function materialIcon(type: MaterialTypeKey, path: string | null): string {
  if (path) {
    for (const [pattern, icon] of EXTENSION_ICONS) {
      if (pattern.test(path)) return icon;
    }
  }
  return TYPE_ICONS[type];
}

/** Bytes → human size. A missing/invalid byte count is NOT rendered as 0 MB. */
export function formatFileSize(bytes: number | null | undefined): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
    return NOT_AVAILABLE;
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function baseName(path: string | null): string | null {
  if (!path) return null;
  const segments = path.split("?")[0].split("/");
  const last = segments[segments.length - 1];
  return last ? decodeURIComponent(last) : null;
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export interface CourseMaterialView {
  id: string;
  title: string;
  description: string;
  materialType: MaterialTypeKey;
  typeLabel: string;
  icon: string;
  sizeLabel: string;
  /** Storage object key for download/delete; null for link-only materials. */
  filePath: string | null;
  externalUrl: string | null;
  fileName: string;
  isPublished: boolean;
  courseName: string | null;
  className: string | null;
  createdAt: Date | null;
  /** Lowercased haystack for the client-side search box. */
  searchText: string;
}

export function toCourseMaterialView(
  raw: CourseMaterialWithDetails,
): CourseMaterialView {
  const materialType = toMaterialTypeKey(raw.material_type);
  const filePath = raw.file_url ?? null;
  const title = raw.title ?? "";
  const description = raw.description ?? "";
  const courseName = raw.courses?.name ?? null;
  const className = raw.classes?.name ?? null;

  return {
    id: raw.id,
    title,
    description,
    materialType,
    typeLabel: MATERIAL_TYPE_LABELS[materialType],
    icon: materialIcon(materialType, filePath),
    sizeLabel: formatFileSize(raw.file_size_bytes),
    filePath,
    externalUrl: raw.external_url ?? null,
    fileName: baseName(filePath) ?? (title || raw.id),
    isPublished: PUBLISHED_VISIBILITIES.has(String(raw.visibility ?? "")),
    courseName,
    className,
    createdAt: toDate(raw.created_at),
    searchText: [title, description, courseName].filter(Boolean).join(" ").toLowerCase(),
  };
}
