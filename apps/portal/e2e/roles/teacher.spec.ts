import { defineRoleSuite } from './suite';

defineRoleSuite({
  role: 'teacher',
  allowed: [{path:'/teacher/home',text:/Teacher Dashboard/},{path:'/teacher/my-classes',text:/1A/},{path:'/teacher/attendance'},{path:'/teacher/assessments'},{path:'/teacher/timetable'},{path:'/teacher/materials'}],
  uiRefused: ['/finance/dashboard','/admin/dashboard','/principal/dashboard'],
});
