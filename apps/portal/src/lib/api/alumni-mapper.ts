// Boundary mapper for GET /alumni and GET /alumni/:id.
//
// WHY THIS FILE EXISTS: the portal's Alumni type used to declare a profile that
// the `alumni` table does not have. Of graduation_class / degree_earned /
// achievements / current_occupation / current_company / current_location /
// is_willing_to_mentor / is_public_profile / bio, the table (see
// backend/prisma/schema.prisma model alumni) has NONE — its real columns are
// graduation_year, degree_obtained, current_email, current_phone, current_city,
// current_country, linkedin_url, is_contactable, status, full_name,
// last_class_id. GET /alumni returns raw Prisma rows with no projection, so
// every one of those fields arrived `undefined` and the alumni screens rendered
// empty: directory cards were a name plus "Class of YYYY" with a blank body,
// and the admin table printed "-" in Occupation / Employer / Location on every
// row. Employment lives on the joined `alumni_employment` rows, and the city /
// country are two separate columns — so the values DO exist, they just have to
// be derived here (exactly as fetchAlumniEvents / fetchAlumniDonations already
// derive their own columns in alumni.ts).

/** One joined `alumni_employment` row (columns per schema.prisma). */
export interface AlumniEmploymentRow {
  company_name?: string | null;
  job_title?: string | null;
  industry?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_current?: boolean | null;
}

/**
 * The alumnus shape the portal screens read.
 *
 * Only fields the `alumni` table can actually produce, plus the four the mapper
 * below derives from real columns/joins. graduation_class / achievements /
 * is_public_profile / bio / is_willing_to_mentor were REMOVED from this type:
 * no such columns exist, so they were permanently `undefined` and the type was
 * advertising data the backend can never send. graduation_class would need the
 * list route to include the `classes` relation behind last_class_id;
 * achievements / bio / mentorship consent are not modelled at all.
 */
export interface Alumni {
  id: string;
  tenant_id: string;
  student_id: string;
  graduation_year: number;
  full_name?: string | null;
  current_email?: string | null;
  current_phone?: string | null;
  current_city?: string | null;
  current_country?: string | null;
  status?: string | null;
  linkedin_url?: string | null;
  is_contactable: boolean;
  /** Derived from `degree_obtained`. */
  degree_earned?: string | null;
  /** Derived from alumni_employment[].job_title. */
  current_occupation?: string | null;
  /** Derived from alumni_employment[].company_name. */
  current_company?: string | null;
  /** Derived from current_city + current_country. */
  current_location?: string | null;
  alumni_employment?: AlumniEmploymentRow[];
  students?: {
    first_name?: string | null;
    last_name?: string | null;
    profiles?: { full_name?: string | null } | null;
  } | null;
  created_at: string;
  updated_at: string;
}

/** Raw `alumni` row as GET /alumni sends it (real columns + joins only). */
export interface AlumniRow {
  id?: string;
  full_name?: string | null;
  degree_obtained?: string | null;
  current_city?: string | null;
  current_country?: string | null;
  is_contactable?: boolean | null;
  alumni_employment?: AlumniEmploymentRow[] | null;
  students?: {
    first_name?: string | null;
    last_name?: string | null;
    profiles?: { full_name?: string | null } | null;
  } | null;
  [key: string]: unknown;
}

/**
 * Pick the employment row that represents "where they work now".
 *
 * The list route sends `take: 1` ordered by start_date desc, so there is only
 * ever one. The detail route sends every row — prefer the one flagged
 * is_current, because `start_date` is a NULLABLE @db.Date and Postgres sorts
 * NULLs FIRST on `ORDER BY start_date DESC`, which would otherwise surface an
 * undated historical job as the current one.
 */
function pickEmployment(
  rows: AlumniEmploymentRow[] | null | undefined,
): AlumniEmploymentRow | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return rows.find((r) => r.is_current === true) ?? rows[0];
}

/** "Nairobi, KE" from the two separate columns; null when neither is set. */
function deriveLocation(row: AlumniRow): string | null {
  // current_country is @db.VarChar(2) — an ISO-3166 alpha-2 code, not a name.
  const parts = [row.current_city, row.current_country].filter(
    (p): p is string => typeof p === 'string' && p.trim().length > 0,
  );
  return parts.length > 0 ? parts.join(', ') : null;
}

/**
 * `alumni.full_name` is nullable and NEITHER write path populates it:
 * createAlumni persists only the CreateAlumniDto fields and convertToAlumni
 * persists student_id/emails/graduation_year/tenant_id. So it is NULL for every
 * portal-created alumnus and the admin table's Name column rendered blank.
 * Fall back to the joined student identity the backend already selects.
 */
function deriveFullName(row: AlumniRow): string | null {
  if (typeof row.full_name === 'string' && row.full_name.trim()) {
    return row.full_name;
  }
  const s = row.students;
  const joined = [s?.first_name, s?.last_name]
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .join(' ');
  if (joined) return joined;
  const profileName = s?.profiles?.full_name;
  return typeof profileName === 'string' && profileName.trim()
    ? profileName
    : null;
}

/** Map one raw row to the shape the alumni screens read. */
export function mapAlumnusRow(row: AlumniRow): Alumni {
  const employment = pickEmployment(row.alumni_employment);
  // Cast at the boundary: the required identity/timestamp fields come straight
  // off the wire, only the derived ones are computed here.
  return {
    ...row,
    full_name: deriveFullName(row),
    // degree_obtained is the real column; degree_earned is what the UI reads.
    degree_earned: row.degree_obtained ?? null,
    current_occupation: employment?.job_title ?? null,
    current_company: employment?.company_name ?? null,
    current_location: deriveLocation(row),
    // BPB-ALUMNI-PROFILE-CONSENT FR-002: a Boolean default is never consent.
    // The backend no longer emits this legacy flag; absence reads as opt-out.
    is_contactable: row.is_contactable === true,
  } as unknown as Alumni;
}

export function mapAlumniRows(data: unknown): Alumni[] {
  return (Array.isArray(data) ? (data as AlumniRow[]) : []).map(mapAlumnusRow);
}

/**
 * Selector for the "Career Network" tab.
 *
 * MENTORSHIP DECISION (see also AlumniTabContent.tsx): there is no
 * is_willing_to_mentor column, and the tab used to filter on that phantom
 * field, so it showed its empty state no matter how many alumni existed. We do
 * NOT reuse `is_contactable` as a stand-in for mentorship consent:
 *   - is_contactable is NOT NULL DEFAULT true and already carries a different
 *     meaning — alumni-events-stats.helper.ts counts it as "activeAlumni" and
 *     the portal surfaces that as "Active Alumni".
 *   - Because it defaults to true, badging it as "Available for Mentorship"
 *     would advertise mentorship consent for EVERY alumnus, including ones who
 *     never agreed to mentor anybody. Fabricating consent is worse than an
 *     empty tab, and the product itself still lists Mentorship as "coming
 *     soon" (support/alumni/Dashboard.tsx).
 * So the tab is reframed onto what the data honestly supports: alumni the
 * school may contact who have employment on file — the people a student could
 * actually be introduced to. It populates from real rows today; a genuine
 * mentorship programme needs its own opt-in column and consent capture.
 */
export function selectCareerNetwork<
  T extends {
    is_contactable?: boolean;
    current_company?: string | null;
    current_occupation?: string | null;
  },
>(alumni: T[] | undefined | null): T[] {
  return (Array.isArray(alumni) ? alumni : []).filter(
    (a) => a.is_contactable !== false && !!(a.current_company || a.current_occupation),
  );
}
