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
it('J197 uses the selected source version for review, publication and independent withdrawal',async()=>{
  const source = { event_type:'school.changed',source_version:1 };
  let reviewed = false;
  api.get.mockImplementation((url:string)=>Promise.resolve({data:{next_cursor:null,items:url.endsWith('sources')?
    [{...source,state:reviewed?'reviewed':'draft',drafted_by_me:reviewed,allowed_fields:['status'],data_classes:['school']}]:
    [{event_type:source.event_type,state:'requested',requested_by_me:false,data_classes:['school']}]}}));
  api.post.mockImplementation(async()=>{ reviewed=true;return {data:{}}; });
  open('/platform-admin/webhook-event-types','integrations.webhook_event_type.source_list');
  fireEvent.change(await screen.findByLabelText('Review reference',{}, {timeout:15000}),{target:{value:'review'}});
  fireEvent.change(screen.getByLabelText('Review reason'),{target:{value:'checked'}});
  fireEvent.click(await screen.findByRole('button',{name:/Approve school.changed/}));
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/platform/webhook-event-types/sources/decisions',{...source,decision:'reviewed',review_ref:'review',reason:'checked'}));
  const publish=await screen.findByRole('button',{name:/Publish school.changed/});
  await waitFor(()=>expect(publish).toBeEnabled());
  fireEvent.click(publish);
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/platform/webhook-event-types/sources/publications',source));
  const confirm=await screen.findByRole('button',{name:'Confirm withdrawal'});
  await waitFor(()=>expect(confirm).toBeEnabled());
  fireEvent.click(confirm);
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/platform/webhook-event-types/withdrawals',{event_type:source.event_type}));
});

it('J196 publisher publishes a listed draft and revokes with a reason, typing no identifier',async()=>{
  const terms={organization_id:'school',operation:'REFUND',provider:'Example',product_version:'One',environment:'SANDBOX',country:'KE'};
  api.get.mockImplementation((url:string)=>Promise.resolve({data:{next_cursor:null,items:url.endsWith('school-options')?[{id:'school',name:'Hill School'}]:url.endsWith('drafts')?[{id:'draft',...terms,published_at:null,drafted_by_me:false}]:[{id:'decision',...terms,revoked_at:null}]}}));
  api.post.mockResolvedValue({data:{}});
  open('/finance/provider-decisions','finance.provider_decision.publish');
  fireEvent.click(await screen.findByRole('button',{name:'Publish decision'},{timeout:15000}));
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/finance/operation-decisions/drafts/draft/publication'));
  fireEvent.change(await screen.findByLabelText('Revocation reason'),{target:{value:'Contract ended'}});
  fireEvent.click(screen.getByRole('button',{name:'Revoke'}));
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/finance/operation-decisions/decision/revocation',{reason:'Contract ended'}));
});
