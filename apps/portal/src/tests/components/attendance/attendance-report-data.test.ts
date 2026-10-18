import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
vi.mock("@/lib/backend-api", () => ({
  backendApi: { get: (...args: unknown[]) => get(...args) },
}));
vi.mock("@/lib/constants/attendance", () => ({
  ATTENDANCE_STATUS_VALUES: {
    PRESENT: "present",
    ABSENT: "absent",
    LATE: "late",
  },
}));

import { fetchAttendanceReportRows } from "@/components/attendance/attendance-report-data";

describe("fetchAttendanceReportRows", () => {
  beforeEach(() => get.mockReset());

  it("exhausts record pages and aggregates the nested attendance-entry contract", async () => {
    get.mockImplementation((_path: string, config?: { params: { page: number } }) => {
      const page = config?.params.page ?? get.mock.calls.length;
      return Promise.resolve({
        data: {
          data: [
            {
              attendance_entries: [
                {
                  student_id: "student-1",
                  status: page === 1 ? "present" : "late",
                  students: {
                    id: "student-1",
                    first_name: "Ada",
                    last_name: "Lovelace",
                    admission_number: "ADM-1",
                  },
                },
              ],
            },
          ],
          meta: {
            total: 2,
            page,
            limit: 1,
            hasMore: page === 1,
          },
        },
      });
    });

    await expect(fetchAttendanceReportRows("class-1")).resolves.toEqual([
      expect.objectContaining({
        student_id: "student-1",
        name: "Ada Lovelace",
        admission_number: "ADM-1",
        present: 1,
        late: 1,
        total: 2,
        attendanceRate: 50,
      }),
    ]);
    expect(get).toHaveBeenNthCalledWith(1, "/attendance/records", {
      params: { class_id: "class-1", page: 1, limit: 100 },
    });
    expect(get).toHaveBeenNthCalledWith(2, "/attendance/records", {
      params: { class_id: "class-1", page: 2, limit: 100 },
    });
  });
});
