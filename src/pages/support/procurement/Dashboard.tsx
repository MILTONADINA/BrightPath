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

  const getStatusBadge = (status: string) => { switch (status) { case "approved": return <Badge className="bg-green-100 text-green-800">Approved</Badge>; case "pending": return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>; case "processing": return <Badge className="bg-blue-100 text-blue-800">Processing</Badge>; case "rejected": return <Badge className="bg-red-100 text-red-800">Rejected</Badge>; case "completed": return <Badge className="bg-gray-100 text-gray-800">Completed</Badge>; default: return <Badge variant="secondary">{status}</Badge>; } };
  const getPriorityBadge = (priority: string) => { switch (priority) { case "urgent": return <Badge variant="destructive">Urgent</Badge>; case "high": return <Badge className="bg-orange-100 text-orange-800">High</Badge>; case "normal": return <Badge variant="outline">Normal</Badge>; case "low": return <Badge variant="secondary">Low</Badge>; default: return <Badge variant="outline">{priority}</Badge>; } };
  const formatCurrency = (amount: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount);

  const statCards = [
    { label: "Pending Requisitions", value: stats?.pendingRequisitions || 0, icon: AccessTimeIcon, color: "text-yellow-600" },
    { label: "Approved", value: stats?.approvedRequisitions || 0, icon: CheckCircleIcon, color: "text-green-600" },
    { label: "Active POs", value: stats?.activePOs || 0, icon: ShoppingCartIcon, color: "text-blue-600" },
    { label: "Suppliers", value: stats?.suppliers || 0, icon: BusinessIcon, color: "text-purple-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div><h1 className="text-3xl font-bold tracking-tight">Procurement Dashboard</h1><p className="text-muted-foreground">Requisitions, purchase orders, and vendor management</p></div>
        <div className="flex gap-2"><Button variant="outline"><DescriptionIcon className="mr-2 h-4 w-4" />Reports</Button><Button onClick={() => setIsRequisitionDialogOpen(true)}><AddIcon className="mr-2 h-4 w-4" />New Requisition</Button></div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{statCards.map((stat) => (<Card key={stat.label}><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? "..." : stat.value}</div></CardContent></Card>))}</div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="requisitions">Requisitions</TabsTrigger><TabsTrigger value="orders">Purchase Orders</TabsTrigger><TabsTrigger value="suppliers">Suppliers</TabsTrigger><TabsTrigger value="analytics">Analytics</TabsTrigger></TabsList>

        <TabsContent value="requisitions" className="space-y-4">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><DescriptionIcon className="h-5 w-5" />Purchase Requisitions</CardTitle><CardDescription>Review and approve purchase requests</CardDescription></CardHeader>
            <CardContent>{requisitionsLoading ? (<p>Loading requisitions...</p>) : requisitions && requisitions.length > 0 ? (<div className="space-y-3">{requisitions.map((req: PurchaseRequisition) => (<div key={req.id} className={`flex items-center justify-between p-4 border rounded-lg ${req.priority === "urgent" ? "border-red-200 bg-red-50" : ""}`}><div><div className="flex items-center gap-2"><h4 className="font-medium">{req.title}</h4>{getStatusBadge(req.status)}{getPriorityBadge(req.priority)}</div><p className="text-sm text-muted-foreground">{req.category} • {format(new Date(req.created_at), "PP")}</p><p className="text-sm mt-1">{req.description?.substring(0, 100)}...</p></div><div className="flex items-center gap-2"><div className="text-right mr-2"><p className="font-bold">{formatCurrency(req.estimated_cost)}</p><p className="text-xs text-muted-foreground">Estimated</p></div>{req.status === "pending" && (<><Button size="sm" variant="outline" onClick={() => updateStatusMutation.mutate({ reqId: req.id, status: "rejected" })}><CancelIcon className="h-4 w-4" /></Button><Button size="sm" onClick={() => updateStatusMutation.mutate({ reqId: req.id, status: "approved" })}><CheckCircleIcon className="h-4 w-4 mr-1" />Approve</Button></>)}</div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><DescriptionIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No requisitions found</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orders">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShoppingCartIcon className="h-5 w-5" />Purchase Orders</CardTitle><CardDescription>Track active and completed orders</CardDescription></CardHeader>
            <CardContent>{purchaseOrders && purchaseOrders.length > 0 ? (<div className="space-y-3">{purchaseOrders.map((po: PurchaseOrder) => (<div key={po.id} className="flex items-center justify-between p-4 border rounded-lg"><div><div className="flex items-center gap-2"><h4 className="font-medium">{po.po_number}</h4>{getStatusBadge(po.status)}</div><p className="text-sm text-muted-foreground">{po.suppliers?.name}</p><p className="text-xs text-muted-foreground">Ordered: {format(new Date(po.order_date), "PP")}{po.expected_delivery && ` • Expected: ${format(new Date(po.expected_delivery), "PP")}`}</p></div><div className="text-right"><p className="font-bold">{formatCurrency(po.total_amount)}</p><Button size="sm" variant="outline" className="mt-1">View Details</Button></div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><ShoppingCartIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No purchase orders found</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suppliers">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><BusinessIcon className="h-5 w-5" />Vendor Directory</CardTitle><CardDescription>Manage approved suppliers</CardDescription></CardHeader>
            <CardContent>{suppliers && suppliers.length > 0 ? (<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{suppliers.map((supplier: Supplier) => (<div key={supplier.id} className="border rounded-lg p-4"><h4 className="font-medium">{supplier.name}</h4><p className="text-sm text-muted-foreground">{supplier.category}</p><div className="mt-2 text-sm space-y-1">{supplier.contact_email && (<p className="text-muted-foreground">{supplier.contact_email}</p>)}{supplier.contact_phone && (<p className="text-muted-foreground">{supplier.contact_phone}</p>)}{supplier.rating && (<div className="flex items-center gap-1"><span className="text-yellow-500">★</span><span>{supplier.rating}/5</span></div>)}</div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><BusinessIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No suppliers registered</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUpIcon className="h-5 w-5" />Procurement Analytics</CardTitle><CardDescription>Spending trends and insights</CardDescription></CardHeader>
            <CardContent><div className="grid gap-4 md:grid-cols-2"><div className="p-4 border rounded-lg"><h4 className="font-medium mb-2">Monthly Spending</h4><div className="text-3xl font-bold text-blue-600 mb-2">{formatCurrency(2450000)}</div><Progress value={72} className="h-2" /><p className="text-xs text-muted-foreground mt-1">72% of quarterly budget</p></div><div className="p-4 border rounded-lg"><h4 className="font-medium mb-2">Average Processing Time</h4><div className="text-3xl font-bold text-green-600 mb-2">3.2 days</div><p className="text-sm text-muted-foreground">From requisition to PO</p></div><div className="p-4 border rounded-lg"><h4 className="font-medium mb-2">Top Category</h4><div className="text-2xl font-bold">Office Supplies</div><p className="text-sm text-muted-foreground">32% of total purchases</p></div><div className="p-4 border rounded-lg"><h4 className="font-medium mb-2">Savings Achieved</h4><div className="text-3xl font-bold text-green-600">{formatCurrency(156000)}</div><p className="text-sm text-muted-foreground">Through bulk ordering</p></div></div></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isRequisitionDialogOpen} onOpenChange={setIsRequisitionDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>New Purchase Requisition</DialogTitle><DialogDescription>Submit a request for goods or services</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Title</label><Input value={newRequisition.title} onChange={(e) => setNewRequisition({ ...newRequisition, title: e.target.value })} placeholder="e.g., Office Stationery for Term 2" className="mt-1" /></div>
            <div><label className="text-sm font-medium">Category</label><Select value={newRequisition.category} onValueChange={(value) => setNewRequisition({ ...newRequisition, category: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent><SelectItem value="office_supplies">Office Supplies</SelectItem><SelectItem value="teaching_materials">Teaching Materials</SelectItem><SelectItem value="lab_equipment">Lab Equipment</SelectItem><SelectItem value="sports_equipment">Sports Equipment</SelectItem><SelectItem value="furniture">Furniture</SelectItem><SelectItem value="it_equipment">IT Equipment</SelectItem><SelectItem value="maintenance">Maintenance</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>
            <div><label className="text-sm font-medium">Priority</label><Select value={newRequisition.priority} onValueChange={(value) => setNewRequisition({ ...newRequisition, priority: value as CreateRequisitionInput['priority'] })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select priority" /></SelectTrigger><SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="normal">Normal</SelectItem><SelectItem value="high">High</SelectItem><SelectItem value="urgent">Urgent</SelectItem></SelectContent></Select></div>
            <div><label className="text-sm font-medium">Estimated Cost (KES)</label><Input type="number" value={newRequisition.estimatedCost || ""} onChange={(e) => setNewRequisition({ ...newRequisition, estimatedCost: parseFloat(e.target.value) || 0 })} placeholder="0.00" className="mt-1" /></div>
            <div><label className="text-sm font-medium">Description</label><Textarea value={newRequisition.description} onChange={(e) => setNewRequisition({ ...newRequisition, description: e.target.value })} placeholder="Describe items needed and justification..." className="mt-1" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsRequisitionDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createMutation.isPending || !newRequisition.title || !newRequisition.category}>{createMutation.isPending ? "Submitting..." : "Submit Requisition"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
