/**
 * PrefectDialog — Create/appoint prefect dialog
 */

import React from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PrefectBoardMember } from "@/lib/api/institution";

const SCHOOL_POSITIONS = [
  "Head Boy",
  "Head Girl",
  "Deputy Head Boy",
  "Deputy Head Girl",
  "Games Captain",
  "Library Prefect",
  "Dining Hall Prefect",
  "Chapel Prefect",
  "Entertainment Prefect",
];

const HOUSE_POSITIONS = [
  "House Captain",
  "House Vice-Captain",
  "House Prefect",
];

export const HOUSES = ["Eagles", "Hawks", "Falcons", "Lions"];

export interface PrefectFormData {
  student_id: string;
  position: string;
  category: PrefectBoardMember["category"];
  house_name: string;
  responsibilities: string;
  appointed_date: string;
}

export const EMPTY_PREFECT_FORM: PrefectFormData = {
  student_id: "",
  position: "",
  category: "school",
  house_name: "",
  responsibilities: "",
  appointed_date: new Date().toISOString().split("T")[0],
};

interface PrefectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: PrefectFormData;
  onFormChange: (data: PrefectFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  students?: Array<{ id: string; first_name: string; last_name: string }>;
}

const PrefectDialog: React.FC<PrefectDialogProps> = ({
  open,
  onOpenChange,
  formData,
  onFormChange,
  onSubmit,
  isPending,
  students,
}) => {
  const positions =
    formData.category === "house" ? HOUSE_POSITIONS : SCHOOL_POSITIONS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: "lg" }}>
        <DialogHeader>
          <DialogTitle>Appoint Prefect</DialogTitle>
          <DialogDescription>
            Assign a student to a leadership position
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div>
            <Label>Student</Label>
            <Select
              value={formData.student_id}
              onValueChange={(v) =>
                onFormChange({ ...formData, student_id: v })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {students?.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.first_name} {student.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 2,
            }}
          >
            <div>
              <Label>Category</Label>
              <Select
                value={formData.category}
                onValueChange={(v) =>
                  onFormChange({
                    ...formData,
                    category: v as PrefectBoardMember["category"],
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="school">School</SelectItem>
                  <SelectItem value="house">House</SelectItem>
                  <SelectItem value="class">Class</SelectItem>
                  <SelectItem value="department">Department</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Position</Label>
              <Select
                value={formData.position}
                onValueChange={(v) =>
                  onFormChange({ ...formData, position: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select position" />
                </SelectTrigger>
                <SelectContent>
                  {positions.map((pos) => (
                    <SelectItem key={pos} value={pos}>
                      {pos}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Box>
          {formData.category === "house" && (
            <div>
              <Label>House</Label>
              <Select
                value={formData.house_name}
                onValueChange={(v) =>
                  onFormChange({ ...formData, house_name: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select house" />
                </SelectTrigger>
                <SelectContent>
                  {HOUSES.map((house) => (
                    <SelectItem key={house} value={house}>
                      {house}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Appointment Date</Label>
            <Input
              type="date"
              value={formData.appointed_date}
              onChange={(e) =>
                onFormChange({ ...formData, appointed_date: e.target.value })
              }
            />
          </div>
          <div>
            <Label>Responsibilities (comma separated)</Label>
            <Input
              placeholder="e.g., Assembly, Discipline, Events"
              value={formData.responsibilities}
              onChange={(e) =>
                onFormChange({ ...formData, responsibilities: e.target.value })
              }
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={
              !formData.student_id || !formData.position || isPending
            }
          >
            {isPending ? "Appointing..." : "Appoint"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PrefectDialog;
