import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import {
  useProcurementStats, useRequisitions, usePurchaseOrders, useSuppliers,
  useCreateRequisition, useUpdateRequisitionStatus,
  PurchaseRequisition, PurchaseOrder, Supplier, CreateRequisitionInput,
} from "@/hooks/useProcurement";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function ProcurementDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("requisitions");
  const [isRequisitionDialogOpen, setIsRequisitionDialogOpen] = useState(false);
  const [newRequisition, setNewRequisition] = useState<CreateRequisitionInput>({ title: "", category: "", description: "", estimatedCost: 0, priority: "normal" });

  const { data: stats, isLoading, error: statsError } = useProcurementStats();
  const { data: requisitions, isLoading: requisitionsLoading, error: requisitionsError } = useRequisitions();
  const { data: purchaseOrders, error: purchaseOrdersError } = usePurchaseOrders();
  const { data: suppliers, error: suppliersError } = useSuppliers();

  const createMutation = useCreateRequisition();
  const updateStatusMutation = useUpdateRequisitionStatus();

  const handleCreate = () => { createMutation.mutate(newRequisition, { onSuccess: () => { setIsRequisitionDialogOpen(false); setNewRequisition({ title: "", category: "", description: "", estimatedCost: 0, priority: "normal" }); } }); };

  const getStatusBadge = (status: string) => { switch (status) { case "approved": return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Approved</Badge>; case "pending": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Pending</Badge>; case "processing": return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>Processing</Badge>; case "rejected": return <Badge sx={{ bgcolor: 'error.light', color: 'error.main' }}>Rejected</Badge>; case "completed": return <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>Completed</Badge>; default: return <Badge variant="secondary">{status}</Badge>; } };
  const getPriorityBadge = (priority: string) => { switch (priority) { case "urgent": return <Badge variant="destructive">Urgent</Badge>; case "high": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>High</Badge>; case "normal": return <Badge variant="outline">Normal</Badge>; case "low": return <Badge variant="secondary">Low</Badge>; default: return <Badge variant="outline">{priority}</Badge>; } };
  const formatCurrency = (amount: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount);

  const statCards = [
    { label: "Pending Requisitions", value: stats?.pendingRequisitions || 0, icon: AccessTimeIcon, color: "text-yellow-600" },
    { label: "Approved", value: stats?.approvedRequisitions || 0, icon: CheckCircleIcon, color: "text-green-600" },
    { label: "Active POs", value: stats?.activePOs || 0, icon: ShoppingCartIcon, color: "text-blue-600" },
    { label: "Suppliers", value: stats?.suppliers || 0, icon: BusinessIcon, color: "text-purple-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Procurement Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Requisitions, purchase orders, and vendor management</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}><Button variant="outline"><DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />Reports</Button><Button onClick={() => setIsRequisitionDialogOpen(true)}><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />New Requisition</Button></Box>
      </Box>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value}</Box></CardContent></Card>))}</Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="requisitions">Requisitions</TabsTrigger><TabsTrigger value="orders">Purchase Orders</TabsTrigger><TabsTrigger value="suppliers">Suppliers</TabsTrigger><TabsTrigger value="analytics">Analytics</TabsTrigger></TabsList>

        <TabsContent value="requisitions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><DescriptionIcon sx={{ height: 20, width: 20 }} />Purchase Requisitions</CardTitle><CardDescription>Review and approve purchase requests</CardDescription></CardHeader>
            <CardContent>{requisitionsLoading ? (<p>Loading requisitions...</p>) : requisitions && requisitions.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{requisitions.map((req: PurchaseRequisition) => (<div key={req.id} className={`flex items-center justify-between p-4 border rounded-lg ${req.priority === "urgent" ? "border-red-200 bg-red-50" : ""}`}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="h4" sx={{ fontWeight: 500 }}>{req.title}</Box>{getStatusBadge(req.status)}{getPriorityBadge(req.priority)}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{req.category} • {format(new Date(req.created_at), "PP")}</Box><Box component="p" sx={{ fontSize: '0.875rem', mt: 0.5 }}>{req.description?.substring(0, 100)}...</Box></div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box sx={{ textAlign: 'right', mr: 1 }}><Box component="p" sx={{ fontWeight: 700 }}>{formatCurrency(req.estimated_cost)}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Estimated</Box></Box>{req.status === "pending" && (<><Button size="sm" variant="outline" onClick={() => updateStatusMutation.mutate({ reqId: req.id, status: "rejected" })}><CancelIcon sx={{ height: 16, width: 16 }} /></Button><Button size="sm" onClick={() => updateStatusMutation.mutate({ reqId: req.id, status: "approved" })}><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Approve</Button></>)}</Box></div>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No requisitions found</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orders">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><ShoppingCartIcon sx={{ height: 20, width: 20 }} />Purchase Orders</CardTitle><CardDescription>Track active and completed orders</CardDescription></CardHeader>
            <CardContent>{purchaseOrders && purchaseOrders.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{purchaseOrders.map((po: PurchaseOrder) => (<Box key={po.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="h4" sx={{ fontWeight: 500 }}>{po.po_number}</Box>{getStatusBadge(po.status)}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{po.suppliers?.name}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Ordered: {format(new Date(po.order_date), "PP")}{po.expected_delivery && ` • Expected: ${format(new Date(po.expected_delivery), "PP")}`}</Box></div><Box sx={{ textAlign: 'right' }}><Box component="p" sx={{ fontWeight: 700 }}>{formatCurrency(po.total_amount)}</Box><Button size="sm" variant="outline" sx={{ mt: 0.5 }}>View Details</Button></Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><ShoppingCartIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No purchase orders found</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suppliers">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><BusinessIcon sx={{ height: 20, width: 20 }} />Vendor Directory</CardTitle><CardDescription>Manage approved suppliers</CardDescription></CardHeader>
            <CardContent>{suppliers && suppliers.length > 0 ? (<Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>{suppliers.map((supplier: Supplier) => (<Box key={supplier.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}><Box component="h4" sx={{ fontWeight: 500 }}>{supplier.name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{supplier.category}</Box><Box sx={{ mt: 1, fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>{supplier.contact_email && (<Box component="p" sx={{ color: 'text.secondary' }}>{supplier.contact_email}</Box>)}{supplier.contact_phone && (<Box component="p" sx={{ color: 'text.secondary' }}>{supplier.contact_phone}</Box>)}{supplier.rating && (<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><Box component="span" sx={{ color: 'warning.main' }}>★</Box><span>{supplier.rating}/5</span></Box>)}</Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No suppliers registered</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><TrendingUpIcon sx={{ height: 20, width: 20 }} />Procurement Analytics</CardTitle><CardDescription>Spending trends and insights</CardDescription></CardHeader>
            <CardContent><Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}><Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Monthly Spending</Box><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'blue.600', mb: 1 }}>{formatCurrency(2450000)}</Box><Progress value={72} sx={{ height: 8 }} /><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>72% of quarterly budget</Box></Box><Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Average Processing Time</Box><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600', mb: 1 }}>3.2 days</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>From requisition to PO</Box></Box><Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Top Category</Box><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Office Supplies</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>32% of total purchases</Box></Box><Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Savings Achieved</Box><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600' }}>{formatCurrency(156000)}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Through bulk ordering</Box></Box></Box></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isRequisitionDialogOpen} onOpenChange={setIsRequisitionDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>New Purchase Requisition</DialogTitle><DialogDescription>Submit a request for goods or services</DialogDescription></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Title</label><Input value={newRequisition.title} onChange={(e) => setNewRequisition({ ...newRequisition, title: e.target.value })} placeholder="e.g., Office Stationery for Term 2" sx={{ mt: 0.5 }} /></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Category</label><Select value={newRequisition.category} onValueChange={(value) => setNewRequisition({ ...newRequisition, category: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent><SelectItem value="office_supplies">Office Supplies</SelectItem><SelectItem value="teaching_materials">Teaching Materials</SelectItem><SelectItem value="lab_equipment">Lab Equipment</SelectItem><SelectItem value="sports_equipment">Sports Equipment</SelectItem><SelectItem value="furniture">Furniture</SelectItem><SelectItem value="it_equipment">IT Equipment</SelectItem><SelectItem value="maintenance">Maintenance</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Priority</label><Select value={newRequisition.priority} onValueChange={(value) => setNewRequisition({ ...newRequisition, priority: value as CreateRequisitionInput['priority'] })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select priority" /></SelectTrigger><SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="normal">Normal</SelectItem><SelectItem value="high">High</SelectItem><SelectItem value="urgent">Urgent</SelectItem></SelectContent></Select></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Estimated Cost (KES)</label><Input type="number" value={newRequisition.estimatedCost || ""} onChange={(e) => setNewRequisition({ ...newRequisition, estimatedCost: parseFloat(e.target.value) || 0 })} placeholder="0.00" sx={{ mt: 0.5 }} /></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Description</label><Textarea value={newRequisition.description} onChange={(e) => setNewRequisition({ ...newRequisition, description: e.target.value })} placeholder="Describe items needed and justification..." sx={{ mt: 0.5 }} /></div>
          </Box>
          <DialogFooter><Button variant="outline" onClick={() => setIsRequisitionDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createMutation.isPending || !newRequisition.title || !newRequisition.category}>{createMutation.isPending ? "Submitting..." : "Submit Requisition"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
