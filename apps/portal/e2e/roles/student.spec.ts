import { defineRoleSuite } from './suite';

defineRoleSuite({
  role: 'student',
  allowed: [{path:'/student/home',text:/E2E Student A/},{path:'/student/grades'},{path:'/student/attendance'},{path:'/student/timetable'},{path:'/student/fees'},{path:'/student/announcements'}],
  uiRefused: ['/admin/dashboard','/finance/dashboard','/parent/home'],
});
