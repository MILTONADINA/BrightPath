import { defineRoleSuite } from './suite';
import { data } from './support';

const s1 = data.tenants.A.schools.s1;

defineRoleSuite({
  role: 'admin',
  allowed: [
    { path: '/admin/dashboard', text: /Admin Dashboard/ },
    { path: '/admin/classes', text: /1A/ },
    { path: '/admin/users-roles', text: /E2E Teacher A/ },
    { path: '/students', text: /Stu Dent/ },
    { path: '/staff', text: /E2E Teacher A/ },
    { path: '/finance/dashboard', text: /Finance Dashboard/ },
    { path: '/admin/school-settings' },
  ],
  uiRefused: ['/owner/console', '/teacher/home', '/parent/home'],
  extraApi: [
    {
      // The student is already placed by the seed, so a working endpoint answers 201 or 409.
      id: 'enrollment-create',
      method: 'POST',
      path: () => '/academic/enrollment',
      body: { student_id: s1.studentId, class_id: s1.classId },
      oneOf: [201, 409],
    },
  ],
});
