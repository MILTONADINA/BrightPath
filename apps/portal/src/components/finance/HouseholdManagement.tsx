/**
 * Household Management Component
 * Manage family groupings for consolidated billing
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PhoneIcon from "@mui/icons-material/Phone";
import PlaceIcon from "@mui/icons-material/Place";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useHouseholds } from "@/hooks/useHouseholds";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { useQueryClient } from "@tanstack/react-query";

export function HouseholdManagement() {
  const { households, createHousehold, isCreating, isLoading, error } = useHouseholds();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    household_name: "",
    phone: "",
    email: "",
    address: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createHousehold(
      {
        name: formData.household_name,
        primary_contact_phone: formData.phone || undefined,
        primary_contact_email: formData.email || undefined,
        address: formData.address || undefined,
      },
      {
        onSuccess: () => {
          setIsDialogOpen(false);
          setFormData({
            household_name: "",
            phone: "",
            email: "",
            address: "",
          });
        },
      }
    );
  };

  if (isLoading) {
    return <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}><CircularProgress /></Box>;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load households"
        retry={() => void queryClient.invalidateQueries({ queryKey: ["households"] })}
      />
    );
  }

  return (
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
      <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 2 } }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box component="h2" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>Household Management</Box>
          <Box component="p" sx={{ fontSize: { lg: '0.875rem' }, color: 'text.secondary', mt: { md: 0.5 } }}>
            Group students by family for consolidated billing
          </Box>
        </Box>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button sx={{ width: { sm: 'auto' }, flexShrink: 0, minHeight: { md: '44px' }, fontSize: { md: '1rem' } }}>
              <AddIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
              New Household
            </Button>
          </DialogTrigger>
          <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
            <DialogHeader>
              <DialogTitle sx={{ fontSize: { md: '1.25rem' } }}>Create Household</DialogTitle>
              <DialogDescription sx={{ fontSize: { lg: '0.875rem' } }}>
                Add a new family household for billing purposes
              </DialogDescription>
            </DialogHeader>
            <Box component="form" onSubmit={handleSubmit} sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                <Label htmlFor="household_name" sx={{ fontSize: { md: '0.875rem' } }}>Household Name</Label>
                <Input
                  id="household_name"
                  placeholder="e.g., The Kamau Family"
                  value={formData.household_name}
                  onChange={(e) =>
                    setFormData({ ...formData, household_name: e.target.value })
                  }
                  required
                  sx={{ minHeight: { md: '44px' }, fontSize: { md: '1rem' } }}
                />
              </Box>

              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                <Label htmlFor="phone" sx={{ fontSize: { md: '0.875rem' } }}>Phone Number</Label>
                <Box sx={{ position: 'relative' }}>
                  <PhoneIcon sx={{ position: 'absolute', left: { sm: 12 }, top: { md: 12 }, height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
                  <Input
                    id="phone"
                    type="tel"
                    sx={{ pl: { md: 4.5 }, minHeight: { md: '44px' }, fontSize: { md: '1rem' } }}
                    placeholder="+254..."
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </Box>
              </Box>

              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                <Label htmlFor="email" sx={{ fontSize: { md: '0.875rem' } }}>Email</Label>
                <Box sx={{ position: 'relative' }}>
                  <MailIcon sx={{ position: 'absolute', left: { sm: 12 }, top: { md: 12 }, height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
                  <Input
                    id="email"
                    type="email"
                    sx={{ pl: { md: 4.5 }, minHeight: { md: '44px' }, fontSize: { md: '1rem' } }}
                    placeholder="family@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </Box>
              </Box>

              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                <Label htmlFor="address" sx={{ fontSize: { md: '0.875rem' } }}>Address</Label>
                <Box sx={{ position: 'relative' }}>
                  <PlaceIcon sx={{ position: 'absolute', left: { sm: 12 }, top: { md: 12 }, height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
                  <Input
                    id="address"
                    sx={{ pl: { md: 4.5 }, minHeight: { md: '44px' }, fontSize: { md: '1rem' } }}
                    placeholder="123 Main St, Nairobi"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </Box>
              </Box>

              <Button type="submit" disabled={isCreating} sx={{ width: '100%', minHeight: { md: '44px' }, fontSize: { md: '1rem' } }}>
                {isCreating && <CircularProgress sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 }, animation: 'spin 1s linear infinite' }} />}
                Create Household
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>

      {households.length === 0 ? (
        <Box sx={{ textAlign: "center", py: 6, color: "text.secondary" }}>No households found.</Box>
      ) : (
        <Box sx={{ display: 'grid', gap: { md: 2 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
          {households.map((household) => (
          <Card key={household.id}>
            <CardHeader sx={{ pb: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { sm: 1 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, minWidth: 0, flex: 1 }}>
                  <PeopleIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'primary.main', flexShrink: 0 }} />
                  <CardTitle sx={{ fontSize: { md: '1.125rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{household.name}</CardTitle>
                </Box>
                <Badge variant="secondary" sx={{ fontSize: { md: '0.75rem' }, flexShrink: 0 }}>Active</Badge>
              </Box>
            </CardHeader>
            <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
              {household.primary_contact_phone && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '0.875rem' } }}>
                  <PhoneIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', flexShrink: 0 }} />
                  <span>{household.primary_contact_phone}</span>
                </Box>
              )}
              {household.primary_contact_email && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '0.875rem' } }}>
                  <MailIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', flexShrink: 0 }} />
                  <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{household.primary_contact_email}</Box>
                </Box>
              )}
              {household.address && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '0.875rem' } }}>
                  <PlaceIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', flexShrink: 0 }} />
                  <Box component="span" sx={{ color: 'text.secondary' }}>{household.address}</Box>
                </Box>
              )}
              {/* No /households/:id detail route or flow exists yet; disable
                  rather than present a control that silently no-ops. */}
              <Button variant="outline" size="sm" disabled title="Household details view is coming soon" sx={{ width: '100%', mt: { md: 1.5 }, minHeight: { md: '36px' }, fontSize: { md: '0.875rem' } }}>
                View Details
              </Button>
            </CardContent>
          </Card>
          ))}
        </Box>
      )}
    </Box>
  );
}
