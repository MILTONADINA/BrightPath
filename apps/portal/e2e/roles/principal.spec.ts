import { defineRoleSuite } from './suite';

defineRoleSuite({
  role: 'principal',
  allowed: [{path:'/principal/dashboard',text:/Principal Dashboard/},{path:'/principal/approvals'},{path:'/principal/reports'},{path:'/principal/courses'},{path:'/secondary'}],
  uiRefused: ['/finance/dashboard','/teacher/home','/admin/dashboard'],
});
