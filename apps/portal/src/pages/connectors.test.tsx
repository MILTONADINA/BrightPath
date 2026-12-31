import { Suspense, type ComponentType, type ReactNode } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { platformRoutes } from '@/routes/platform.routes';
import { financeRoutes } from '@/routes/finance.routes';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({backendApi: api}));
vi.mock('@/components/DashboardLayout',()=>({DashboardLayout:({children}:{children:ReactNode})=>children}));
vi.mock('@/components/layout/RoleBasedLayout',async()=>({RoleBasedLayout:(await import('react-router-dom')).Outlet}));
vi.mock('@/routes/route-utils',()=>({RBACRouteWrapper:({Component}:{Component:ComponentType})=><Suspense><Component/></Suspense>}));
function open(path:string,grant:string){
  expect(opensRoute(path,NAV_OPERATION_BINDINGS[path],new Set([grant]))).toBe(true);
  const router=createMemoryRouter([...platformRoutes,...financeRoutes],{initialEntries:[path]});
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router}/></QueryClientProvider>);
}
it('J197 requests withdrawal from the published list',async()=>{
  api.get.mockImplementation((url:string)=>Promise.resolve({data:{items:url.endsWith('sources')?[]:[{event_type:'attendance.marked',schema_version:'1',data_classes:['school'],approved:true,state:'published'}],next_cursor:null}}));
  open('/platform-admin/webhook-event-types','integrations.webhook_event_type.source_list');
  fireEvent.change(await screen.findByLabelText('Withdrawal reason',{}, {timeout:15000}),{target:{value:'Retire schema'}});
  fireEvent.click(await screen.findByRole('button',{name:'Request withdrawal'}));
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/platform/webhook-event-types/withdrawal-requests',{event_type:'attendance.marked',reason:'Retire schema'}));
});
it('J196 publisher selects a draft without entering an identifier',async()=>{
  api.get.mockResolvedValue({data:{can_publish:true,can_draft:false,items:[{id:'draft',operation:'REFUND',provider:'Example',version:1,state:'draft',allowed:true}],next_cursor:null}});
  open('/finance/provider-decisions','finance.governance.provider.publish');
  fireEvent.click(await screen.findByRole('button',{name:'Publish decision'},{timeout:15000}));
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/finance/provider-decisions/publications',{draft_id:'draft'}));
});
