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

export interface UniversityHostel {
  id: string;
  name: string;
  type: string;
  capacity: number;
  occupied: number;
  tenant_id: string;
}

export interface MessBill {
  id: string;
  student_id: string;
  amount: number;
  period: string;
  status: string;
  tenant_id: string;
}
