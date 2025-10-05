import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ["subscription-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_plans")
        .select("*")
        .eq("is_active", true)
        .order("base_price");

      if (error) throw error;
      return data;
    },
  });
}

export function useOrganizationSubscription(organizationId?: string) {
  return useQuery({
    queryKey: ["organization-subscription", organizationId],
    queryFn: async () => {
      if (!organizationId) return null;

      const { data, error } = await supabase
        .from("organization_subscriptions")
        .select(`
          *,
          plan:subscription_plans(*),
          addons:organization_subscription_addons(
            *,
            addon:subscription_addons(*)
          )
        `)
        .eq("organization_id", organizationId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!organizationId,
  });
}

export function useSubscriptionUsage(organizationId?: string) {
  return useQuery({
    queryKey: ["subscription-usage", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];

      const { data, error } = await supabase
        .from("subscription_usage")
        .select("*")
        .eq("organization_id", organizationId)
        .order("metric_name");

      if (error) throw error;
      return data;
    },
    enabled: !!organizationId,
  });
}

export function useSubscriptionInvoices(organizationId?: string) {
  return useQuery({
    queryKey: ["subscription-invoices", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];

      const { data, error } = await supabase
        .from("subscription_invoices")
        .select("*")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data;
    },
    enabled: !!organizationId,
  });
}

export function useSubscriptionAddons() {
  return useQuery({
    queryKey: ["subscription-addons"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_addons")
        .select("*")
        .eq("is_active", true)
        .order("addon_type", { ascending: true })
        .order("price", { ascending: true });

      if (error) throw error;
      return data;
    },
  });
}

export function useCreateSubscription() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      organizationId,
      planId,
      billingCycle,
    }: {
      organizationId: string;
      planId: string;
      billingCycle: string;
    }) => {
      // Get plan details
      const { data: plan, error: planError } = await supabase
        .from("subscription_plans")
        .select("*")
        .eq("id", planId)
        .single();

      if (planError) throw planError;

      const nextBillingDate = new Date();
      if (billingCycle === "monthly") {
        nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
      } else if (billingCycle === "quarterly") {
        nextBillingDate.setMonth(nextBillingDate.getMonth() + 3);
      } else if (billingCycle === "yearly") {
        nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
      }

      const { data, error } = await supabase
        .from("organization_subscriptions")
        .insert({
          organization_id: organizationId,
          plan_id: planId,
          status: "active",
          price_paid: plan.base_price,
          billing_cycle: billingCycle,
          next_billing_date: nextBillingDate.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization-subscription"] });
      toast({
        title: "Subscription activated",
        description: "Your subscription has been successfully activated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (subscriptionId: string) => {
      const { data, error } = await supabase
        .from("organization_subscriptions")
        .update({
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
          auto_renew: false,
        })
        .eq("id", subscriptionId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization-subscription"] });
      toast({
        title: "Subscription cancelled",
        description: "Your subscription has been cancelled.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useAddSubscriptionAddon() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      subscriptionId,
      addonId,
      quantity = 1,
    }: {
      subscriptionId: string;
      addonId: string;
      quantity?: number;
    }) => {
      // Get addon details
      const { data: addon, error: addonError } = await supabase
        .from("subscription_addons")
        .select("*")
        .eq("id", addonId)
        .single();

      if (addonError) throw addonError;

      const { data, error } = await supabase
        .from("organization_subscription_addons")
        .insert({
          organization_subscription_id: subscriptionId,
          addon_id: addonId,
          quantity,
          price_paid: addon.price * quantity,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization-subscription"] });
      toast({
        title: "Add-on activated",
        description: "The add-on has been added to your subscription.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
