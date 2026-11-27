/**
 * Network Creation Wizard
 * Group Owner creates network -> adds institutions -> assigns principals
 */

import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import PeopleIcon from "@mui/icons-material/People";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/useToast";
import { createNetwork } from "@/lib/api/platform";
import Box from "@mui/material/Box";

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
    resolver: zodFormResolver(networkSchema),
    defaultValues: {
      name: "",
      description: "",
      currency: "USD",
    },
  });

  const onSubmit = async (data: NetworkFormData) => {
    setIsLoading(true);
    try {
      // PlatformNetwork has no description field (no /platform/networks resource yet).
      const network = await createNetwork({ name: data.name });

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
    void navigate(networkId ? `/platform/networks?created=${networkId}` : "/platform/networks"); // navigate result is handled by the router
  };

  const submitForm = form.handleSubmit(onSubmit);
  return (
    <Box sx={{ maxWidth: '56rem', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Create Network</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Set up a group network to manage multiple institutions
        </Box>
      </Box>

      {/* Progress Steps */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
        {[
          { num: 1, label: "Network Info", icon: BusinessIcon },
          { num: 2, label: "Add Institutions", icon: PeopleIcon },
          { num: 3, label: "Assign Plans", icon: AttachMoneyIcon },
          { num: 4, label: "Complete", icon: CheckCircleIcon },
        ].map((s) => (
          <Box key={s.num} sx={{ display: 'flex', alignItems: 'center' }}>
            <div
              className={`flex items-center justify-center w-10 h-10 rounded-full ${
                step >= s.num ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              <s.icon sx={{ height: 20, width: 20 }} />
            </div>
            <Box component="span" sx={{ ml: 1, fontSize: '0.875rem', fontWeight: 500 }}>{s.label}</Box>
          </Box>
        ))}
      </Box>

      {/* Step 1: Network Info */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Network Information</CardTitle>
            <CardDescription>Basic details about your network</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <Box component="form" onSubmit={(e) => { void submitForm(e); /* onSubmit catches its own errors */ }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
                  {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
                  Continue
                </Button>
              </Box>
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
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              You can add institutions from the network management page after completing setup.
            </Box>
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
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Plan assignment can be configured from the network management page.
            </Box>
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
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'green.600' }}>
              <CheckCircleIcon sx={{ height: 20, width: 20 }} />
              <span>Network created successfully</span>
            </Box>
            <Button onClick={completeWizard}>Go to Networks</Button>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
