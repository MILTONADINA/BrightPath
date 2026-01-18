import React, { useState } from 'react';
import CheckIcon from "@mui/icons-material/Check";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import CloseIcon from "@mui/icons-material/Close";
import CoffeeIcon from "@mui/icons-material/Coffee";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import ErrorIcon from "@mui/icons-material/Error";
import LightModeIcon from "@mui/icons-material/LightMode";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { ErrorState } from "@/components/shared/ErrorState";
import {
  useEcdChildren,
  useFeedingLogs,
  useNapLogs,
  useLogMeal,
  useLogNap,
  type MealFormData,
  type NapFormData,
} from '@/hooks/useMealsNaps';
import { useTranslation } from "react-i18next";

const MealsNaps: React.FC = () => {
  const today = format(new Date(), 'yyyy-MM-dd');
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
  const { data: children } = useEcdChildren();
  const { data: feedingLogs } = useFeedingLogs(selectedChild || undefined, today);
  const { data: napLogs } = useNapLogs(selectedChild || undefined, today);
  const logMealMutation = useLogMeal(selectedChild, () => 
    setMealForm({ meal_type: '', ate_amount: '', food_items: '', notes: '' })
  );
  const logNapMutation = useLogNap(selectedChild, () =>
    setNapForm({ nap_start: '', nap_end: '', quality: '', notes: '' })
  );

  const mealTypes = [
    { value: 'breakfast', label: 'Breakfast', icon: CoffeeIcon, time: '8:00 AM' },
    { value: 'morning_snack', label: 'Morning Snack', icon: LightModeIcon, time: '10:30 AM' },
    { value: 'lunch', label: 'Lunch', icon: Utensils, time: '12:00 PM' },
    { value: 'afternoon_snack', label: 'Afternoon Snack', icon: Sunset, time: '2:30 PM' }
  ];

  const ateAmounts = [
    { value: 'all', label: 'Ate All', icon: CheckIcon, color: 'bg-green-100 text-green-700' },
    { value: 'most', label: 'Ate Most', icon: CheckIcon, color: 'bg-lime-100 text-lime-700' },
    { value: 'some', label: 'Ate Some', icon: ErrorIcon, color: 'bg-yellow-100 text-yellow-700' },
    { value: 'little', label: 'Ate Little', icon: ErrorIcon, color: 'bg-orange-100 text-orange-700' },
    { value: 'none', label: 'Did Not Eat', icon: CloseIcon, color: 'bg-red-100 text-red-700' }
  ];

  const napQualities = [
    { value: 'deep_sleep', label: 'Deep Sleep', color: 'bg-green-100' },
    { value: 'light_sleep', label: 'Light Sleep', color: 'bg-blue-100' },
    { value: 'restless', label: 'Restless', color: 'bg-yellow-100' },
    { value: 'refused', label: 'Refused to Sleep', color: 'bg-red-100' },
    { value: 'woke_crying', label: 'Woke Crying', color: 'bg-orange-100' }
  ];

  const getMealStatus = (mealType: string) => {
    return feedingLogs?.find(log => log.meal_type === mealType);
  };

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Utensils className="h-8 w-8 text-orange-500" />
            Meals & Naps
          </h1>
          <p className="text-muted-foreground">
            Track feeding and rest times • {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>

        {/* Child Selection */}
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {children?.map(child => (
                <Button
                  key={child.id}
                  variant={selectedChild === child.id ? 'default' : 'outline'}
                  onClick={() => setSelectedChild(child.id)}
                >
                  <ChildCareIcon className="mr-2 h-4 w-4" />
                  {child.first_name} {child.last_name}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {selectedChild && (
          <Tabs defaultValue="meals">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="meals" className="flex items-center gap-2">
                <Utensils className="h-4 w-4" />
                Meals
              </TabsTrigger>
              <TabsTrigger value="naps" className="flex items-center gap-2">
                <DarkModeIcon className="h-4 w-4" />
                Naps
              </TabsTrigger>
            </TabsList>

            {/* Meals Tab */}
            <TabsContent value="meals" className="space-y-4">
              {/* Today's Meals Status */}
              <Card>
                <CardHeader>
                  <CardTitle>Today's Meals</CardTitle>
                  <CardDescription>Quick overview of meal times</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {mealTypes.map(meal => {
                      const logged = getMealStatus(meal.value);
                      return (
                        <div 
                          key={meal.value}
                          className={`p-4 rounded-lg border-2 ${logged ? 'border-green-300 bg-green-50' : 'border-gray-200'}`}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <meal.icon className={`h-5 w-5 ${logged ? 'text-green-600' : 'text-gray-400'}`} />
                            <span className="font-medium">{meal.label}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{meal.time}</p>
                          {logged ? (
                            <Badge className="mt-2" variant="outline">
                              {ateAmounts.find(a => a.value === logged.ate_amount)?.label || 'Logged'}
                            </Badge>
                          ) : (
                            <Badge className="mt-2" variant="secondary">Not logged</Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Log New Meal */}
              <Card>
                <CardHeader>
                  <CardTitle>Log Meal</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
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
                  </div>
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
                    disabled={!mealForm.meal_type || !mealForm.ate_amount}
                  >
                    Log Meal
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Naps Tab */}
            <TabsContent value="naps" className="space-y-4">
              {/* Today's Naps */}
              <Card>
                <CardHeader>
                  <CardTitle>Today's Naps</CardTitle>
                </CardHeader>
                <CardContent>
                  {napLogs?.length ? (
                    <div className="space-y-3">
                      {napLogs.map((nap, index) => (
                        <div key={nap.id} className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                          <div className="flex items-center gap-3">
                            <DarkModeIcon className="h-5 w-5 text-purple-500" />
                            <div>
                              <p className="font-medium">
                                {nap.start_time} - {nap.end_time || 'ongoing'}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {/* duration calc logic might need update if properties change, but assuming simple display for now */}
                                {nap.start_time ? 'Recorded' : 'In progress'}
                              </p>
                            </div>
                          </div>
                          <Badge>
                            {napQualities.find(q => q.value === nap.quality)?.label || nap.quality}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-muted-foreground py-4">No naps logged today</p>
                  )}
                </CardContent>
              </Card>

              {/* Log New Nap */}
              <Card>
                <CardHeader>
                  <CardTitle>Log Nap</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Start Time</Label>
                      <Input
                        type="time"
                        value={napForm.nap_start}
                        onChange={(e) => setNapForm(prev => ({ ...prev, nap_start: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label>End Time (optional)</Label>
                      <Input
                        type="time"
                        value={napForm.nap_end}
                        onChange={(e) => setNapForm(prev => ({ ...prev, nap_end: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Sleep Quality</Label>
                    <Select 
                      value={napForm.quality} 
                      onValueChange={(v) => setNapForm(prev => ({ ...prev, quality: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="How did they sleep?" />
                      </SelectTrigger>
                      <SelectContent>
                        {napQualities.map(quality => (
                          <SelectItem key={quality.value} value={quality.value}>
                            {quality.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Notes (optional)</Label>
                    <Textarea
                      placeholder="Any observations?"
                      value={napForm.notes}
                      onChange={(e) => setNapForm(prev => ({ ...prev, notes: e.target.value }))}
                    />
                  </div>
                  <Button 
                    onClick={() => logNapMutation.mutate(napForm)}
                    disabled={!napForm.nap_start}
                  >
                    Log Nap
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}

        {!selectedChild && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              Please select a child to log meals and naps
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
};

export default MealsNaps;
