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

export function HouseholdManagement() {
  const { households, createHousehold, isCreating } = useHouseholds();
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
        ...formData,
        school_id: "", // Will be filled from profile context
        primary_guardian_id: null,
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

  return (
    <div className="space-y-8 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 sm:gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-4xl sm:text-3xl md:text-2xl font-bold">Household Management</h2>
          <p className="text-xl sm:text-lg md:text-base lg:text-sm text-muted-foreground mt-3 sm:mt-2 md:mt-1">
            Group students by family for consolidated billing
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto shrink-0 min-h-[56px] sm:min-h-[52px] md:min-h-[44px] text-xl sm:text-lg md:text-base touch-manipulation">
              <AddIcon className="mr-3 sm:mr-2 h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4" />
              New Household
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-3xl sm:text-2xl md:text-xl">Create Household</DialogTitle>
              <DialogDescription className="text-xl sm:text-lg md:text-base lg:text-sm">
                Add a new family household for billing purposes
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-5 md:space-y-4">
              <div className="space-y-3 sm:space-y-2">
                <Label htmlFor="household_name" className="text-lg sm:text-base md:text-sm">Household Name</Label>
                <Input
                  id="household_name"
                  placeholder="e.g., The Kamau Family"
                  value={formData.household_name}
                  onChange={(e) =>
                    setFormData({ ...formData, household_name: e.target.value })
                  }
                  required
                  className="min-h-[56px] sm:min-h-[52px] md:min-h-[44px] text-xl sm:text-lg md:text-base"
                />
              </div>

              <div className="space-y-3 sm:space-y-2">
                <Label htmlFor="phone" className="text-lg sm:text-base md:text-sm">Phone Number</Label>
                <div className="relative">
                  <PhoneIcon className="absolute left-4 sm:left-3 top-5 sm:top-4 md:top-3 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    className="pl-14 sm:pl-12 md:pl-9 min-h-[56px] sm:min-h-[52px] md:min-h-[44px] text-xl sm:text-lg md:text-base"
                    placeholder="+254..."
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-3 sm:space-y-2">
                <Label htmlFor="email" className="text-lg sm:text-base md:text-sm">Email</Label>
                <div className="relative">
                  <MailIcon className="absolute left-4 sm:left-3 top-5 sm:top-4 md:top-3 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    className="pl-14 sm:pl-12 md:pl-9 min-h-[56px] sm:min-h-[52px] md:min-h-[44px] text-xl sm:text-lg md:text-base"
                    placeholder="family@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-3 sm:space-y-2">
                <Label htmlFor="address" className="text-lg sm:text-base md:text-sm">Address</Label>
                <div className="relative">
                  <PlaceIcon className="absolute left-4 sm:left-3 top-5 sm:top-4 md:top-3 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
                  <Input
                    id="address"
                    className="pl-14 sm:pl-12 md:pl-9 min-h-[56px] sm:min-h-[52px] md:min-h-[44px] text-xl sm:text-lg md:text-base"
                    placeholder="123 Main St, Nairobi"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>
              </div>

              <Button type="submit" disabled={isCreating} className="w-full min-h-[56px] sm:min-h-[52px] md:min-h-[44px] text-xl sm:text-lg md:text-base touch-manipulation">
                {isCreating && <CircularProgress className="mr-3 sm:mr-2 h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 animate-spin" />}
                Create Household
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {households.map((household) => (
          <Card key={household.id}>
            <CardHeader className="pb-4 sm:pb-3">
              <div className="flex items-start justify-between gap-3 sm:gap-2">
                <div className="flex items-center gap-3 sm:gap-2 min-w-0 flex-1">
                  <PeopleIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-5 md:w-5 text-primary shrink-0" />
                  <CardTitle className="text-2xl sm:text-xl md:text-lg truncate">{household.household_name}</CardTitle>
                </div>
                <Badge variant="secondary" className="text-base sm:text-sm md:text-xs shrink-0">Active</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-2">
              {household.phone && (
                <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-base md:text-sm">
                  <PhoneIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
                  <span>{household.phone}</span>
                </div>
              )}
              {household.email && (
                <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-base md:text-sm">
                  <MailIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
                  <span className="truncate">{household.email}</span>
                </div>
              )}
              {household.address && (
                <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-base md:text-sm">
                  <PlaceIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">{household.address}</span>
                </div>
              )}
              <Button variant="outline" size="sm" className="w-full mt-5 sm:mt-4 md:mt-3 min-h-[52px] sm:min-h-[48px] md:min-h-[36px] text-lg sm:text-base md:text-sm touch-manipulation">
                View Details
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
