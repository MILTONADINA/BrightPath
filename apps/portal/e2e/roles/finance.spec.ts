import { defineRoleSuite } from './suite';

defineRoleSuite({
  role: 'finance',
  allowed: [{path:'/finance/dashboard',text:/Finance Dashboard/},{path:'/finance/invoices',text:/Invoices/},{path:'/finance/reports'}],
  uiRefused: ['/admin/dashboard','/teacher/home','/principal/dashboard'],
});
