import type { MessBill } from '@/hooks/useBoarding/types';

/**
 * Row projections for the Recent Mess Bills table.
 *
 * The table used to render the literal string "Student Name" in every row, and
 * to read `bill.month` and `bill.amount` — names GET /boarding/mess-bills has
 * never sent. `mess_bills` has `billing_period_start` (@db.Date),
 * `total_amount` (@db.Decimal(10,2), so a STRING on the wire) and
 * `payment_status`; there is no `amount` and no `month` column, so
 * `bill.amount.toLocaleString()` threw for any tenant with a bill.
 */

export function messBillStudentName(bill: MessBill): string {
  const s = bill.hostel_allocations?.student_program_enrollments?.students;
  const name = [s?.first_name, s?.last_name].filter(Boolean).join(' ').trim();
  if (name) return s?.admission_number ? `${name} (${s.admission_number})` : name;
  return s?.admission_number ?? 'Unknown student';
}

/**
 * `billing_period_start` is a calendar DAY at UTC midnight. Slicing the ISO
 * string keeps the recorded month put; `new Date(...).toLocaleDateString()`
 * would drag it into the previous month for every viewer west of UTC.
 */
export function messBillPeriod(bill: MessBill): string {
  const raw = bill.billing_period_start;
  if (typeof raw !== 'string' || raw.length < 7) return '—';
  const [year, month] = raw.slice(0, 7).split('-');
  const monthIndex = Number(month) - 1;
  const MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return MONTHS[monthIndex] ? `${MONTHS[monthIndex]} ${year}` : '—';
}
