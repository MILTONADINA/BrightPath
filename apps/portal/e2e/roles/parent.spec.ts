import { defineRoleSuite } from './suite';

defineRoleSuite({
  role: 'parent',
  allowed: [{path:'/parent/home',text:/E2E Student A/},{path:'/parent/child-grades',text:/E2E Student A/},{path:'/parent/child-attendance'},{path:'/parent/child-fees'},{path:'/parent/messages'},{path:'/parent/profile'}],
  uiRefused: ['/admin/dashboard','/finance/dashboard','/teacher/home'],
});
