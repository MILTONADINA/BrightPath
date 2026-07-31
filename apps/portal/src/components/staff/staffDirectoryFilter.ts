import type { StaffMember } from "@/types/common";

export function filterStaffDirectory(
  staff: StaffMember[],
  searchQuery: string,
  roleFilter: string,
  departmentFilter: string,
): StaffMember[] {
  const search = searchQuery.toLowerCase();
  return staff.filter((member) => {
    const matchesSearch = search === "" ||
      (member.profiles?.full_name?.toLowerCase().includes(search) ?? false) ||
      (member.employee_number?.toLowerCase().includes(search) ?? false);
    const departmentNames = member.departments?.map(
      (department) => department.department_name.toLowerCase(),
    ) ?? [];
    let matchesRole = true;
    if (roleFilter === "teacher") {
      matchesRole = departmentNames.some(
        (department) => department.includes("teaching") || department === "academic",
      );
    } else if (roleFilter === "admin") {
      matchesRole = departmentNames.some((department) => department.includes("admin"));
    } else if (roleFilter === "support") {
      matchesRole = !departmentNames.some(
        (department) =>
          department.includes("teaching") ||
          department === "academic" ||
          department.includes("admin"),
      );
    }
    const matchesDepartment = departmentFilter === "all" ||
      member.departments?.some(
        (department) => department.department_id === departmentFilter,
      );
    return matchesSearch && matchesRole && matchesDepartment;
  });
}
