/**
 * Network Creation Wizard
 * Group Owner creates network → adds institutions → assigns principals
 */

import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import PeopleIcon from "@mui/icons-material/People";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";

const networkSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  description: z.string().optional(),
  currency: z.string().default("USD"),
});

type NetworkFormData = z.infer<typeof networkSchema>;

export default function NetworkWizard() {
  const [step, setStep] = useState(1);
  const [networkId, setNetworkId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const form = useForm<NetworkFormData>({
    resolver: zodResolver(networkSchema),
    defaultValues: {
      name: "",
      description: "",
      currency: "USD",
    },
  });

  const onSubmit = async (data: NetworkFormData) => {
    setIsLoading(true);
    try {
      // Create network
      const { data: network, error } = await supabase
        .from("networks")
        .insert({
          name: data.name,
          description: data.description,
        })
        .select()
        .single();

      if (error) throw error;

      setNetworkId(network.id);
      toast({
        title: "Network created",
        description: "Now add institutions to your network.",
      });
      setStep(2);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error creating network:", error);
      toast({
        title: "Error",
        description: "Failed to create network. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const completeWizard = () => {
    toast({
      title: "Setup complete",
      description: "Your network has been created successfully.",
    });
    navigate("/platform/networks");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Create Network</h1>
        <p className="text-muted-foreground">
          Set up a group network to manage multiple institutions
        </p>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-between mb-8">
        {[
          { num: 1, label: "Network Info", icon: BusinessIcon },
          { num: 2, label: "Add Institutions", icon: PeopleIcon },
          { num: 3, label: "Assign Plans", icon: AttachMoneyIcon },
          { num: 4, label: "Complete", icon: CheckCircleIcon },
        ].map((s) => (
          <div key={s.num} className="flex items-center">
            <div
              className={`flex items-center justify-center w-10 h-10 rounded-full ${
                step >= s.num ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              <s.icon className="h-5 w-5" />
            </div>
            <span className="ml-2 text-sm font-medium">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Step 1: Network Info */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Network Information</CardTitle>
            <CardDescription>Basic details about your network</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Network Name</FormLabel>
                      <FormControl>
                        <Input placeholder="My School Network" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="About this network..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                      <FormControl>
                        <Input placeholder="USD" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={isLoading}>
                  {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                  Continue
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Add Institutions */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Add Institutions</CardTitle>
            <CardDescription>Add schools to your network</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You can add institutions from the network management page after completing setup.
            </p>
            <Button onClick={() => setStep(3)}>Continue</Button>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Assign Plans */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Assign Plans</CardTitle>
            <CardDescription>Configure plans for your institutions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Plan assignment can be configured from the network management page.
            </p>
            <Button onClick={() => setStep(4)}>Continue</Button>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Complete */}
      {step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Setup Complete</CardTitle>
            <CardDescription>Your network is ready</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2 text-green-600">
              <CheckCircleIcon className="h-5 w-5" />
              <span>Network created successfully</span>
            </div>
            <Button onClick={completeWizard}>Go to Networks</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
