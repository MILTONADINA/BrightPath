import React, { useMemo, useState } from 'react';
import CheckIcon from "@mui/icons-material/Check";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import CloseIcon from "@mui/icons-material/Close";
import CoffeeIcon from "@mui/icons-material/Coffee";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import ErrorIcon from "@mui/icons-material/Error";
import LightModeIcon from "@mui/icons-material/LightMode";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import BedtimeIcon from "@mui/icons-material/Bedtime";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import { formatDbDate } from '@/lib/db-calendar-date';

import {
  useEcdChildren,
  useFeedingLogs,
  useNapLogs,
  useLogMeal,
  useLogNap,
  type MealFormData,
  type NapFormData,
} from '@/hooks/useMealsNaps';

import Box from "@mui/material/Box";
import { NapLogSection } from "./NapLogSection";
import { ErrorState } from '@/components/shared/ErrorState';

const MealsNaps: React.FC = () => {
  const { locale, isLoading: configLoading } = useTenantConfig();
  // INV-TIME-003: resolve one @db.Date tenant day for this displayed workflow;
  // feed/nap reads and both writes receive this exact pinned value.
  const displayedDay = useMemo(
    () => configLoading ? '' : tenantToday(locale.timezone),
    [configLoading, locale.timezone],
  );
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [mealForm, setMealForm] = useState<MealFormData>({
    meal_type: '',
    ate_amount: '',
    food_items: '',
    notes: ''
  });
  const [napForm, setNapForm] = useState<NapFormData>({
    nap_start: '',
    nap_end: '',
    quality: '',
    notes: ''
  });

  // Use hooks instead of inline queries
  const { data: children, error: childrenError, refetch: refetchChildren } = useEcdChildren();
  const { data: feedingLogs, error: feedingError, refetch: refetchFeeding } = useFeedingLogs(selectedChild || undefined, displayedDay);
  const { data: napLogs, error: napError, refetch: refetchNaps } = useNapLogs(selectedChild || undefined, displayedDay);
  const logMealMutation = useLogMeal(selectedChild, displayedDay, () =>
    setMealForm({ meal_type: '', ate_amount: '', food_items: '', notes: '' })
  );
  const logNapMutation = useLogNap(selectedChild, displayedDay, () =>
    setNapForm({ nap_start: '', nap_end: '', quality: '', notes: '' })
  );

  const mealTypes = [
    { value: 'breakfast', label: 'Breakfast', icon: CoffeeIcon, time: '8:00 AM' },
    { value: 'morning_snack', label: 'Morning Snack', icon: LightModeIcon, time: '10:30 AM' },
    { value: 'lunch', label: 'Lunch', icon: RestaurantIcon, time: '12:00 PM' },
    { value: 'afternoon_snack', label: 'Afternoon Snack', icon: BedtimeIcon, time: '2:30 PM' }
  ];

  const ateAmounts = [
    { value: 'all', label: 'Ate All', icon: CheckIcon, color: 'bg-green-100 text-green-700' },
    { value: 'most', label: 'Ate Most', icon: CheckIcon, color: 'bg-lime-100 text-lime-700' },
    { value: 'some', label: 'Ate Some', icon: ErrorIcon, color: 'bg-yellow-100 text-yellow-700' },
    { value: 'little', label: 'Ate Little', icon: ErrorIcon, color: 'bg-orange-100 text-orange-700' },
    { value: 'none', label: 'Did Not Eat', icon: CloseIcon, color: 'bg-red-100 text-red-700' }
  ];

  const getMealStatus = (mealType: string) => {
    return feedingLogs?.find(log => log.meal_type === mealType);
  };

  const readError = childrenError || feedingError || napError;
  // INV-TRUTH-001: an unavailable care log must not render as no meals or naps recorded.
  if (readError) return <ErrorState error={readError} retry={() => { void refetchChildren(); if (selectedChild) { void refetchFeeding(); void refetchNaps(); } }} />;

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <RestaurantIcon sx={{ height: 32, width: 32, color: 'warning.main' }} />
            Meals &amp; Naps
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track feeding and rest times • {formatDbDate(displayedDay, 'EEEE, MMMM d, yyyy', '')}
          </Box>
        </div>

        {/* Child Selection */}
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {children?.map(child => (
                <Button
                  key={child.id}
                  variant={selectedChild === child.id ? 'default' : 'outline'}
                  onClick={() => setSelectedChild(child.id)}
                >
                  <ChildCareIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  {child.first_name} {child.last_name}
                </Button>
              ))}
            </Box>
          </CardContent>
        </Card>

        {selectedChild && (
          <Tabs defaultValue="meals">
            <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <TabsTrigger value="meals" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <RestaurantIcon sx={{ height: 16, width: 16 }} />
                Meals
              </TabsTrigger>
              <TabsTrigger value="naps" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DarkModeIcon sx={{ height: 16, width: 16 }} />
                Naps
              </TabsTrigger>
            </TabsList>

            {/* Meals Tab */}
            <TabsContent value="meals" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* Today's Meals Status */}
              <Card>
                <CardHeader>
                  <CardTitle>Today's Meals</CardTitle>
                  <CardDescription>Quick overview of meal times</CardDescription>
                </CardHeader>
                <CardContent>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                    {mealTypes.map(meal => {
                      const logged = getMealStatus(meal.value);
                      return (
                        <Box
                          key={meal.value}
                          sx={{
                            p: 2,
                            borderRadius: '8px',
                            border: 2,
                            borderColor: logged ? 'success.light' : 'divider',
                            bgcolor: logged ? 'success.light' : 'transparent',
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                            <meal.icon sx={{ height: 20, width: 20, color: logged ? 'success.main' : 'text.disabled' }} />
                            <Box component="span" sx={{ fontWeight: 500 }}>{meal.label}</Box>
                          </Box>
                          {/* A fixed slot label, not an observation: the tile sits
                              under "Today's Meals" beside a real Logged/Not-logged
                              badge, so a bare "12:00 PM" reads as when the child
                              actually ate. Say which one it is. */}
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Scheduled {meal.time}</Box>
                          {logged ? (
                            <Badge sx={{ mt: 1 }} variant="outline">
                              {ateAmounts.find(a => a.value === logged.ate_amount)?.label || 'Logged'}
                            </Badge>
                          ) : (
                            <Badge sx={{ mt: 1 }} variant="secondary">Not logged</Badge>
                          )}
                        </Box>
                      );
                    })}
                  </Box>
                </CardContent>
              </Card>

              {/* Log New Meal */}
              <Card>
                <CardHeader>
                  <CardTitle>Log Meal</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                    <div>
                      <Label>Meal Type</Label>
                      <Select 
                        value={mealForm.meal_type} 
                        onValueChange={(v) => setMealForm(prev => ({ ...prev, meal_type: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select meal" />
                        </SelectTrigger>
                        <SelectContent>
                          {mealTypes.map(meal => (
                            <SelectItem key={meal.value} value={meal.value}>
                              {meal.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Amount Eaten</Label>
                      <Select 
                        value={mealForm.ate_amount} 
                        onValueChange={(v) => setMealForm(prev => ({ ...prev, ate_amount: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="How much?" />
                        </SelectTrigger>
                        <SelectContent>
                          {ateAmounts.map(amount => (
                            <SelectItem key={amount.value} value={amount.value}>
                              {amount.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </Box>
                  <div>
                    <Label>Food Items (optional)</Label>
                    <Input
                      placeholder="What did they eat?"
                      value={mealForm.food_items}
                      onChange={(e) => setMealForm(prev => ({ ...prev, food_items: e.target.value }))}
                    />
                  </div>
                  <Button
                    onClick={() => logMealMutation.mutate(mealForm)}
                    disabled={!mealForm.meal_type || !mealForm.ate_amount || logMealMutation.isPending || configLoading}
                  >
                    Log Meal
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Naps Tab */}
            <TabsContent value="naps" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <NapLogSection
                napLogs={napLogs}
                napForm={napForm}
                setNapForm={setNapForm}
                onLogNap={() => logNapMutation.mutate(napForm)}
                isLoggingNap={logNapMutation.isPending || configLoading}
              />
            </TabsContent>
          </Tabs>
        )}

        {!selectedChild && (
          <Card>
            <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
              Please select a child to log meals and naps
            </CardContent>
          </Card>
        )}
      </Box>
    </>
  );
};

export default MealsNaps;
