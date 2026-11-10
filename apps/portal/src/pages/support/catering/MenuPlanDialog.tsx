import { Button } from "@/components/ui/button";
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
import type { CreateMealPlanInput } from "@/hooks/useCatering";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

interface MenuPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newMenu: CreateMealPlanInput;
  setNewMenu: (menu: CreateMealPlanInput) => void;
  onSubmit: () => void;
  isPending: boolean;
}

export function MenuPlanDialog({
  open,
  onOpenChange,
  newMenu,
  setNewMenu,
  onSubmit,
  isPending,
}: MenuPlanDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Plan Menu</DialogTitle>
          <DialogDescription>Create a meal plan for a specific date</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date</Box>
            <Input
              type="date"
              value={newMenu.date}
              onChange={(e) => setNewMenu({ ...newMenu, date: e.target.value })}
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Meal Type</Box>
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
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Main Course</Box>
            <Input
              value={newMenu.main_course}
              onChange={(e) => setNewMenu({ ...newMenu, main_course: e.target.value })}
              placeholder="e.g., Grilled Chicken with Rice"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sides</Box>
            <Input
              value={newMenu.sides}
              onChange={(e) => setNewMenu({ ...newMenu, sides: e.target.value })}
              placeholder="e.g., Steamed Vegetables, Salad"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Dessert (Optional)</Box>
            <Input
              value={newMenu.dessert}
              onChange={(e) => setNewMenu({ ...newMenu, dessert: e.target.value })}
              placeholder="e.g., Fresh Fruit"
              sx={{ mt: 0.5 }}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={onSubmit}
            disabled={isPending || !newMenu.date || !newMenu.main_course}
          >
            {isPending ? "Creating..." : "Add to Schedule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
