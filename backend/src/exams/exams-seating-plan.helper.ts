interface SeatingRoom {
  name: string;
  capacity: number;
  rows: number;
  columns: number;
}

export interface ExamSeatingPlanRow {
  exam_timetable_entry_id: string;
  student_id: string;
  tenant_id: string;
  room: string;
  seat_number: string;
  row_number: number;
  column_number: number;
}

/**
 * Lay out candidates without exceeding either the configured room capacity or
 * its physical rows×columns grid. The old loop ignored `capacity`, so a request
 * for a 10-person room with a 5×5 grid silently seated 25 candidates.
 */
export function buildExamSeatingPlan(
  entryId: string,
  tenantId: string,
  studentIds: string[],
  rooms: SeatingRoom[],
): ExamSeatingPlanRow[] {
  const plan: ExamSeatingPlanRow[] = [];
  let studentIndex = 0;

  for (const room of rooms) {
    const usableSeats = Math.min(room.capacity, room.rows * room.columns);
    for (let seatIndex = 0; seatIndex < usableSeats; seatIndex++) {
      if (studentIndex >= studentIds.length) break;
      plan.push({
        exam_timetable_entry_id: entryId,
        student_id: studentIds[studentIndex],
        tenant_id: tenantId,
        room: room.name,
        seat_number: String(seatIndex + 1),
        row_number: Math.floor(seatIndex / room.columns) + 1,
        column_number: (seatIndex % room.columns) + 1,
      });
      studentIndex++;
    }
    if (studentIndex >= studentIds.length) break;
  }
  return plan;
}
