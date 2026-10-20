import { defineRoleSuite } from './suite';

defineRoleSuite({
  role: 'owner',
  allowed: [{path:'/owner/dashboard',text:/E2E Roles Group A/},{path:'/owner/schools',text:/E2E A School 1/},{path:'/owner/billing'},{path:'/owner/assign-principals'}],
  uiRefused: ['/finance/dashboard','/teacher/home','/parent/home'],
});
