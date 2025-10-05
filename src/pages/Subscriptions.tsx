import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useSubscriptionPlans,
  useOrganizationSubscription,
  useSubscriptionUsage,
  useSubscriptionInvoices,
  useSubscriptionAddons,
  useCreateSubscription,
  useCancelSubscription,
  useAddSubscriptionAddon,
} from "@/hooks/useSubscriptions";
import { useAuth } from "@/contexts/AuthContext";
import { Check, X, Calendar, CreditCard, TrendingUp, Zap, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Subscriptions() {
  const { profile } = useAuth();
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [selectedBillingCycle, setSelectedBillingCycle] = useState<string>("monthly");
  const [selectedAddonId, setSelectedAddonId] = useState<string>("");

  const { data: plans, isLoading: plansLoading } = useSubscriptionPlans();
  const { data: currentSubscription } = useOrganizationSubscription(profile?.organization_id);
  const { data: usage } = useSubscriptionUsage(profile?.organization_id);
  const { data: invoices } = useSubscriptionInvoices(profile?.organization_id);
  const { data: addons } = useSubscriptionAddons();

  const createSubscription = useCreateSubscription();
  const cancelSubscription = useCancelSubscription();
  const addAddon = useAddSubscriptionAddon();

  const handleSubscribe = () => {
    if (selectedPlanId && profile?.organization_id) {
      createSubscription.mutate({
        organizationId: profile.organization_id,
        planId: selectedPlanId,
        billingCycle: selectedBillingCycle,
      });
    }
  };

  const handleAddAddon = () => {
    if (selectedAddonId && currentSubscription?.id) {
      addAddon.mutate({
        subscriptionId: currentSubscription.id,
        addonId: selectedAddonId,
      });
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case "starter": return "bg-blue-500";
      case "professional": return "bg-purple-500";
      case "enterprise": return "bg-gradient-hero";
      default: return "bg-gray-500";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "bg-green-500";
      case "cancelled": return "bg-gray-500";
      case "suspended": return "bg-yellow-500";
      case "expired": return "bg-red-500";
      default: return "bg-gray-500";
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Subscription Management</h1>
          <p className="text-muted-foreground">Manage your organization's subscription and billing</p>
        </div>

        {currentSubscription && (
          <Alert className="border-primary/50 bg-primary/5">
            <Zap className="h-4 w-4" />
            <AlertTitle>Current Plan: {currentSubscription.plan?.name}</AlertTitle>
            <AlertDescription>
              Status: <Badge className={getStatusColor(currentSubscription.status)}>{currentSubscription.status}</Badge>
              {currentSubscription.next_billing_date && (
                <span className="ml-2">
                  • Next billing: {format(new Date(currentSubscription.next_billing_date), "MMM dd, yyyy")}
                </span>
              )}
            </AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="plans" className="space-y-6">
          <TabsList>
            <TabsTrigger value="plans">Plans</TabsTrigger>
            <TabsTrigger value="usage">Usage & Limits</TabsTrigger>
            <TabsTrigger value="addons">Add-ons</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
          </TabsList>

          <TabsContent value="plans" className="space-y-6">
            {!currentSubscription && (
              <div className="text-center py-6">
                <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Active Subscription</h3>
                <p className="text-muted-foreground mb-4">Choose a plan to get started</p>
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-3">
              {plans?.map((plan) => (
                <Card key={plan.id} className={currentSubscription?.plan_id === plan.id ? "border-primary shadow-glow" : ""}>
                  <CardHeader>
                    <div className="flex items-center justify-between mb-2">
                      <Badge className={getTierColor(plan.tier)}>{plan.tier}</Badge>
                      {currentSubscription?.plan_id === plan.id && (
                        <Badge variant="outline">Current Plan</Badge>
                      )}
                    </div>
                    <CardTitle className="text-2xl">{plan.name}</CardTitle>
                    <CardDescription>{plan.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <span className="text-4xl font-bold">${plan.base_price}</span>
                      <span className="text-muted-foreground">/{plan.billing_cycle}</span>
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        {plan.max_institutions ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <Zap className="h-4 w-4 text-yellow-500" />
                        )}
                        <span>
                          {plan.max_institutions ? `Up to ${plan.max_institutions}` : "Unlimited"} institutions
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {plan.max_students_per_institution ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <Zap className="h-4 w-4 text-yellow-500" />
                        )}
                        <span>
                          {plan.max_students_per_institution ? `Up to ${plan.max_students_per_institution}` : "Unlimited"} students per institution
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {plan.max_staff_per_institution ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <Zap className="h-4 w-4 text-yellow-500" />
                        )}
                        <span>
                          {plan.max_staff_per_institution ? `Up to ${plan.max_staff_per_institution}` : "Unlimited"} staff per institution
                        </span>
                      </div>
                      {plan.features && typeof plan.features === "object" && (
                        <>
                          {(plan.features as any).ai_tools && (
                            <div className="flex items-center gap-2">
                              <Check className="h-4 w-4 text-green-500" />
                              <span>AI Tools</span>
                            </div>
                          )}
                          {(plan.features as any).analytics && (
                            <div className="flex items-center gap-2">
                              <Check className="h-4 w-4 text-green-500" />
                              <span>{(plan.features as any).analytics} Analytics</span>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {currentSubscription?.plan_id !== plan.id && (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button className="w-full" onClick={() => setSelectedPlanId(plan.id)}>
                            {currentSubscription ? "Switch Plan" : "Get Started"}
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Subscribe to {plan.name}</DialogTitle>
                            <DialogDescription>
                              Choose your billing cycle
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <Select value={selectedBillingCycle} onValueChange={setSelectedBillingCycle}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="monthly">Monthly</SelectItem>
                                <SelectItem value="quarterly">Quarterly</SelectItem>
                                <SelectItem value="yearly">Yearly</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <DialogFooter>
                            <Button onClick={handleSubscribe}>
                              Subscribe Now
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    )}
                    {currentSubscription?.plan_id === plan.id && currentSubscription.status === "active" && (
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => cancelSubscription.mutate(currentSubscription.id)}
                      >
                        Cancel Subscription
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="usage" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {usage?.map((metric) => {
                const percentage = metric.limit_value 
                  ? (metric.current_value / metric.limit_value) * 100 
                  : 0;
                const isUnlimited = !metric.limit_value;
                
                return (
                  <Card key={metric.id}>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <span className="capitalize">{metric.metric_name.replace(/_/g, " ")}</span>
                        <Badge variant={percentage > 80 ? "destructive" : "secondary"}>
                          {metric.current_value} {isUnlimited ? "" : `/ ${metric.limit_value}`}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {!isUnlimited ? (
                        <>
                          <Progress value={percentage} className="mb-2" />
                          <p className="text-sm text-muted-foreground">
                            {percentage.toFixed(1)}% used
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground flex items-center gap-2">
                          <Zap className="h-4 w-4" />
                          Unlimited
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="addons" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {addons?.map((addon) => {
                const isActive = currentSubscription?.addons?.some(
                  (a: any) => a.addon_id === addon.id
                );

                return (
                  <Card key={addon.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between mb-2">
                        <Badge variant={addon.addon_type === "feature" ? "default" : "secondary"}>
                          {addon.addon_type}
                        </Badge>
                        {isActive && <Badge className="bg-green-500">Active</Badge>}
                      </div>
                      <CardTitle>{addon.name}</CardTitle>
                      <CardDescription>{addon.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <span className="text-2xl font-bold">${addon.price}</span>
                        <span className="text-muted-foreground">/{addon.billing_cycle}</span>
                      </div>
                      {!isActive && currentSubscription && (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button className="w-full" onClick={() => setSelectedAddonId(addon.id)}>
                              Add to Plan
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Add {addon.name}</DialogTitle>
                              <DialogDescription>
                                This will be added to your current subscription
                              </DialogDescription>
                            </DialogHeader>
                            <DialogFooter>
                              <Button onClick={handleAddAddon}>
                                Confirm
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="invoices" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Billing History</CardTitle>
                <CardDescription>View your past invoices and payments</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {invoices?.map((invoice) => (
                    <div key={invoice.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <CreditCard className="h-4 w-4" />
                          <span className="font-medium">Invoice #{invoice.invoice_number}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          <span>Due: {format(new Date(invoice.due_date), "MMM dd, yyyy")}</span>
                        </div>
                      </div>
                      <div className="text-right space-y-1">
                        <div className="font-bold">${invoice.amount} {invoice.currency}</div>
                        <Badge className={getStatusColor(invoice.status)}>
                          {invoice.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {(!invoices || invoices.length === 0) && (
                    <p className="text-center text-muted-foreground py-8">
                      No invoices yet
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
