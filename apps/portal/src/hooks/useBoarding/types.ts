/**
 * Boarding - shared types
 */

export interface Dormitory {
  id: string;
  name: string;
  /** Mapped from backend `gender_restriction` — shown in the Type column. */
  dormitory_type: string;
  capacity: number;
  /** Mapped from backend `is_active` → 'active' | 'inactive'. */
  status: string;
  warden_id?: string;
  /** Mapped from backend `building_number`. */
  location?: string;
  // Real backend columns (kept so callers can read either name):
  gender_restriction?: string;
  building_number?: string;
  floor_count?: number;
  is_active?: boolean;
  tenant_id: string;
}

export interface DormitoryRoom {
  id: string;
  dormitory_id: string;
  room_number: string;
  /** Mapped from backend `floor_number`. */
  floor?: number;
  /** Real backend column. */
  floor_number?: number;
  capacity: number;
  room_type?: string;
  dormitories?: Dormitory;
}

export interface BedAllocation {
  id: string;
  student_id: string;
  room_id: string;
  bed_number: string;
  start_date: string;
  end_date?: string;
  status: string;
  students?: { first_name: string; last_name: string };
  dormitory_rooms?: DormitoryRoom;
}

export interface ExeatRequest {
  id: string;
  student_id: string;
  departure_date: string;
  expected_return_date: string;
  actual_return_date?: string;
  /** Observed sign-out (departure) time; null until a departure is recorded. */
  sign_out_time?: string | null;
  /** Observed sign-in (arrival) time; null until a return is recorded. */
  sign_in_time?: string | null;
  /** Server-computed: the recorded sign-in came after the planned leave end. */
  is_late_return?: boolean | null;
  reason: string;
  destination?: string;
  guardian_contact?: string;
  status: string;
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  students?: { first_name: string; last_name: string };
}

export interface BoardingStats {
  totalDormitories: number;
  totalRooms: number;
  totalCapacity: number;
  occupiedBeds: number;
  availableBeds: number;
  occupancyRate: number;
  pendingExeats: number;
  studentsOnExeat: number;
}

/**
 * The WIRE shape of GET /boarding/hostels — `university_hostels` rows,
 * unmapped (boarding-hostels.service returns findMany directly).
 *
 * This declared `{ name, type, capacity, occupied }`, none of which the
 * endpoint sends. The JSX was right and the TYPE was wrong, so the compiler
 * flagged the correct code and nothing flagged the mismatch — which is what a
 * typecheck that compiles zero files buys you.
 */
export interface UniversityHostel {
  id: string;
  tenant_id: string;
  organization_id?: string;
  hostel_name: string;
  hostel_code?: string;
  hostel_type?: string | null;
  total_rooms?: number;
  total_capacity?: number;
  current_occupancy?: number | null;
  location?: string | null;
  mess_attached?: boolean | null;
  /** @db.Decimal(10,2) — a STRING on the wire. */
  fee_per_semester?: string | number | null;
  is_active?: boolean;
}

/**
 * The WIRE shape of GET /boarding/mess-bills.
 *
 * This used to declare `{ amount, period, status }` — three names the endpoint
 * has never sent (`mess_bills` has total_amount / billing_period_start /
 * payment_status and no `amount` or `month` column at all), so the tertiary
 * hostel tab read `bill.amount.toLocaleString()` on `undefined` and the tab
 * threw for any tenant with a mess bill. Declaring the real columns is what
 * lets the compiler catch the next drift.
 */
export interface MessBill {
  id: string;
  tenant_id: string;
  hostel_allocation_id: string;
  /** @db.Date — a calendar day, not an instant. */
  billing_period_start: string;
  billing_period_end: string;
  meal_plan_type?: string | null;
  /** @db.Decimal(10,2) — arrives as a STRING. */
  total_amount: string | number;
  amount_paid: string | number;
  payment_status: string;
  due_date?: string | null;
  hostel_allocations?: {
    student_program_enrollments?: {
      students?: {
        id: string;
        first_name?: string | null;
        last_name?: string | null;
        admission_number?: string | null;
      } | null;
    } | null;
  } | null;
}
