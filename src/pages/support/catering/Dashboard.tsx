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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Catering Dashboard</h1>
          <p className="text-muted-foreground">Menu planning, kitchen operations, and meal service</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <AssignmentIcon className="mr-2 h-4 w-4" />
            Reports
          </Button>
          <Button onClick={() => setIsMenuDialogOpen(true)}>
            <AddIcon className="mr-2 h-4 w-4" />
            Plan Menu
          </Button>
        </div>
      </div>

      {/* Low Stock Alert */}
      {stats?.lowStock && stats.lowStock > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <WarningIcon className="h-5 w-5" />
              {stats.lowStock} Ingredient{stats.lowStock > 1 ? "s" : ""} Running Low
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" className="bg-white" onClick={() => setActiveTab("inventory")}>
              View Inventory
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsLoading ? "..." : stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="menu">Menu Schedule</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="dietary">Dietary</TabsTrigger>
        </TabsList>

        <TabsContent value="menu" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RestaurantIcon className="h-5 w-5" />
                Weekly Menu Schedule
              </CardTitle>
              <CardDescription>Planned meals for upcoming days</CardDescription>
            </CardHeader>
            <CardContent>
              {mealsLoading ? (
                <p>Loading menu...</p>
              ) : mealPlans && mealPlans.length > 0 ? (
                <div className="space-y-3">
                  {mealPlans.map((meal: MealPlan) => (
                    <div key={meal.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{getMealIcon(meal.meal_type)}</span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{format(new Date(meal.date), "EEEE, MMM d")}</h4>
                            <Badge variant="outline" className="capitalize">{meal.meal_type}</Badge>
                          </div>
                          <p className="text-sm font-medium">{meal.main_course}</p>
                          <p className="text-sm text-muted-foreground">
                            {meal.sides} {meal.dessert && `• ${meal.dessert}`}
                          </p>
                        </div>
                      </div>
                      <Button size="sm" variant="outline">Edit</Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <RestaurantIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No menu scheduled</p>
                  <Button className="mt-2" onClick={() => setIsMenuDialogOpen(true)}>
                    Plan First Menu
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingBasket className="h-5 w-5" />
                Kitchen Inventory
              </CardTitle>
              <CardDescription>Track ingredients and supplies</CardDescription>
            </CardHeader>
            <CardContent>
              {inventory && inventory.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {inventory.map((item: KitchenInventory) => {
                    const isLow = item.quantity < 10;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-3 border rounded-lg ${isLow ? "border-orange-200 bg-orange-50" : ""}`}
                      >
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-sm text-muted-foreground">{item.category}</p>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold ${isLow ? "text-orange-600" : ""}`}>
                            {item.quantity} {item.unit}
                          </p>
                          {isLow && <Badge variant="destructive" className="text-xs">Low</Badge>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <ShoppingBasket className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No inventory items</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orders">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AttachMoneyIcon className="h-5 w-5" />
                Supply Orders
              </CardTitle>
              <CardDescription>Track food and supply purchases</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <AddIcon className="h-6 w-6 mb-2" />
                  New Order
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <AssignmentIcon className="h-6 w-6 mb-2" />
                  Order History
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <PeopleIcon className="h-6 w-6 mb-2" />
                  Vendors
                </Button>
              </div>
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
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
                  <div key={diet.type} className="border rounded-lg p-4 text-center">
                    <span className="text-3xl">{diet.emoji}</span>
                    <p className="font-medium mt-2">{diet.type}</p>
                    <p className="text-2xl font-bold text-blue-600">{diet.count}</p>
                    <p className="text-xs text-muted-foreground">students</p>
                  </div>
                ))}
              </div>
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
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Date</label>
              <Input
                type="date"
                value={newMenu.date}
                onChange={(e) => setNewMenu({ ...newMenu, date: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Meal Type</label>
              <Select
                value={newMenu.meal_type}
                onValueChange={(value) => setNewMenu({ ...newMenu, meal_type: value as CreateMealPlanInput['meal_type'] })}
              >
                <SelectTrigger className="mt-1">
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
              <label className="text-sm font-medium">Main Course</label>
              <Input
                value={newMenu.main_course}
                onChange={(e) => setNewMenu({ ...newMenu, main_course: e.target.value })}
                placeholder="e.g., Grilled Chicken with Rice"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Sides</label>
              <Input
                value={newMenu.sides}
                onChange={(e) => setNewMenu({ ...newMenu, sides: e.target.value })}
                placeholder="e.g., Steamed Vegetables, Salad"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Dessert (Optional)</label>
              <Input
                value={newMenu.dessert}
                onChange={(e) => setNewMenu({ ...newMenu, dessert: e.target.value })}
                placeholder="e.g., Fresh Fruit"
                className="mt-1"
              />
            </div>
          </div>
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
    </div>
  );
}
