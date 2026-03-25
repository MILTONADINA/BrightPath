import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AssignmentIcon from "@mui/icons-material/Assignment";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PeopleIcon from "@mui/icons-material/People";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import {
  useCateringStats,
  useMealPlans,
  useKitchenInventory,
  useCreateMealPlan,
  MealPlan,
  KitchenInventory,
  CreateMealPlanInput,
} from "@/hooks/useCatering";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function CateringDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("menu");
  const [isMenuDialogOpen, setIsMenuDialogOpen] = useState(false);
  const [newMenu, setNewMenu] = useState<CreateMealPlanInput>({
    date: "",
    meal_type: "lunch",
    main_course: "",
    sides: "",
    dessert: "",
  });

  // Use hooks
  const { data: stats, isLoading: statsLoading, error: statsError } = useCateringStats();
  const { data: mealPlans, isLoading: mealPlansLoading, error: mealPlansError } = useMealPlans(14);
  const { data: inventory, error: inventoryError } = useKitchenInventory();

  const createMenuMutation = useCreateMealPlan();

  const handleCreateMenu = () => {
    createMenuMutation.mutate(newMenu, {
      onSuccess: () => {
        setIsMenuDialogOpen(false);
        setNewMenu({ date: "", meal_type: "lunch", main_course: "", sides: "", dessert: "" });
      },
    });
  };

  const getMealIcon = (mealType: string) => {
    switch (mealType) {
      case "breakfast": return "🌅";
      case "lunch": return "☀️";
      case "dinner": return "🌙";
      case "snack": return "🍪";
      default: return "🍽️";
    }
  };

  const statCards = [
    { label: "Daily Meals", value: stats?.dailyMeals || 0, icon: PeopleIcon, color: "text-blue-600" },
    { label: "Scheduled This Week", value: stats?.scheduledMeals || 0, icon: CalendarTodayIcon, color: "text-green-600" },
    { label: "Low Stock Items", value: stats?.lowStock || 0, icon: WarningIcon, color: "text-orange-600" },
    { label: "Pending Orders", value: stats?.pendingOrders || 0, icon: ShoppingBasket, color: "text-purple-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Catering Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Menu planning, kitchen operations, and meal service</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Reports
          </Button>
          <Button onClick={() => setIsMenuDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Plan Menu
          </Button>
        </Box>
      </Box>

      {/* Low Stock Alert */}
      {stats?.lowStock && stats.lowStock > 0 && (
        <Card className="border-orange-200" sx={{ bgcolor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats.lowStock} Ingredient{stats.lowStock > 1 ? "s" : ""} Running Low
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("inventory")}>
              View Inventory
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statsLoading ? "..." : stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="menu">Menu Schedule</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="dietary">Dietary</TabsTrigger>
        </TabsList>

        <TabsContent value="menu" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <RestaurantIcon sx={{ height: 20, width: 20 }} />
                Weekly Menu Schedule
              </CardTitle>
              <CardDescription>Planned meals for upcoming days</CardDescription>
            </CardHeader>
            <CardContent>
              {mealsLoading ? (
                <p>Loading menu...</p>
              ) : mealPlans && mealPlans.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {mealPlans.map((meal: MealPlan) => (
                    <Box key={meal.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box component="span" sx={{ fontSize: '1.5rem' }}>{getMealIcon(meal.meal_type)}</Box>
                        <div>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box component="h4" sx={{ fontWeight: 500 }}>{format(new Date(meal.date), "EEEE, MMM d")}</Box>
                            <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>{meal.meal_type}</Badge>
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{meal.main_course}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {meal.sides} {meal.dessert && `• ${meal.dessert}`}
                          </Box>
                        </div>
                      </Box>
                      <Button size="sm" variant="outline">Edit</Button>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <RestaurantIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No menu scheduled</p>
                  <Button sx={{ mt: 1 }} onClick={() => setIsMenuDialogOpen(true)}>
                    Plan First Menu
                  </Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ShoppingBasket sx={{ height: 20, width: 20 }} />
                Kitchen Inventory
              </CardTitle>
              <CardDescription>Track ingredients and supplies</CardDescription>
            </CardHeader>
            <CardContent>
              {inventory && inventory.length > 0 ? (
                <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 1.5 }}>
                  {inventory.map((item: KitchenInventory) => {
                    const isLow = item.quantity < 10;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-3 border rounded-lg ${isLow ? "border-orange-200 bg-orange-50" : ""}`}
                      >
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{item.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.category}</Box>
                        </div>
                        <Box sx={{ textAlign: 'right' }}>
                          <p className={`font-bold ${isLow ? "text-orange-600" : ""}`}>
                            {item.quantity} {item.unit}
                          </p>
                          {isLow && <Badge variant="destructive" sx={{ fontSize: '0.75rem' }}>Low</Badge>}
                        </Box>
                      </div>
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <ShoppingBasket sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No inventory items</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orders">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
                Supply Orders
              </CardTitle>
              <CardDescription>Track food and supply purchases</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <AddIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  New Order
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <AssignmentIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Order History
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Vendors
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dietary">
          <Card>
            <CardHeader>
              <CardTitle>Dietary Requirements</CardTitle>
              <CardDescription>Manage special dietary needs</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                {[
                  { type: "Vegetarian", count: 45, emoji: "🥗" },
                  { type: "Vegan", count: 12, emoji: "🌱" },
                  { type: "Halal", count: 28, emoji: "🍖" },
                  { type: "Gluten-Free", count: 8, emoji: "🌾" },
                  { type: "Nut Allergy", count: 15, emoji: "🥜" },
                  { type: "Lactose-Free", count: 22, emoji: "🥛" },
                  { type: "Kosher", count: 5, emoji: "✡️" },
                  { type: "Other", count: 10, emoji: "📋" },
                ].map((diet) => (
                  <Box key={diet.type} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2, textAlign: 'center' }}>
                    <Box component="span" sx={{ fontSize: '1.875rem' }}>{diet.emoji}</Box>
                    <Box component="p" sx={{ fontWeight: 500, mt: 1 }}>{diet.type}</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>{diet.count}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>students</Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Menu Dialog */}
      <Dialog open={isMenuDialogOpen} onOpenChange={setIsMenuDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Plan Menu</DialogTitle>
            <DialogDescription>Create a meal plan for a specific date</DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date</label>
              <Input
                type="date"
                value={newMenu.date}
                onChange={(e) => setNewMenu({ ...newMenu, date: e.target.value })}
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Meal Type</label>
              <Select
                value={newMenu.meal_type}
                onValueChange={(value) => setNewMenu({ ...newMenu, meal_type: value as CreateMealPlanInput['meal_type'] })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
                  <SelectValue placeholder="Select meal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="breakfast">Breakfast</SelectItem>
                  <SelectItem value="lunch">Lunch</SelectItem>
                  <SelectItem value="dinner">Dinner</SelectItem>
                  <SelectItem value="snack">Snack</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Main Course</label>
              <Input
                value={newMenu.main_course}
                onChange={(e) => setNewMenu({ ...newMenu, main_course: e.target.value })}
                placeholder="e.g., Grilled Chicken with Rice"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sides</label>
              <Input
                value={newMenu.sides}
                onChange={(e) => setNewMenu({ ...newMenu, sides: e.target.value })}
                placeholder="e.g., Steamed Vegetables, Salad"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Dessert (Optional)</label>
              <Input
                value={newMenu.dessert}
                onChange={(e) => setNewMenu({ ...newMenu, dessert: e.target.value })}
                placeholder="e.g., Fresh Fruit"
                sx={{ mt: 0.5 }}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsMenuDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={handleCreateMenu}
              disabled={createMenuMutation.isPending || !newMenu.date || !newMenu.main_course}
            >
              {createMenuMutation.isPending ? "Creating..." : "Add to Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
