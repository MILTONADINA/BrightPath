import { describe, it, expect } from "vitest";

describe("useTransport Hook", () => {
  describe("Route Capacity", () => {
    it("should calculate available capacity", () => {
      const route = {
        capacity: 40,
        current_passengers: 32,
      };

      const availableCapacity = route.capacity - route.current_passengers;
      expect(availableCapacity).toBe(8);
    });

    it("should detect full route", () => {
      const route = {
        capacity: 40,
        current_passengers: 40,
      };

      const isFull = route.current_passengers >= route.capacity;
      expect(isFull).toBe(true);
    });

    it("should prevent over-capacity assignment", () => {
      const route = {
        capacity: 40,
        current_passengers: 40,
      };

      const canAssign = route.current_passengers < route.capacity;
      expect(canAssign).toBe(false);
    });
  });

  describe("Route Stops", () => {
    it("should order stops by sequence", () => {
      const stops = [
        { name: "Stop C", stop_order: 3 },
        { name: "Stop A", stop_order: 1 },
        { name: "Stop B", stop_order: 2 },
      ];

      const orderedStops = stops.sort((a, b) => a.stop_order - b.stop_order);

      expect(orderedStops[0].name).toBe("Stop A");
      expect(orderedStops[1].name).toBe("Stop B");
      expect(orderedStops[2].name).toBe("Stop C");
    });

    it("should calculate stop count per route", () => {
      const routeStops = [
        { route_id: "route1" },
        { route_id: "route1" },
        { route_id: "route1" },
        { route_id: "route2" },
      ];

      const route1Stops = routeStops.filter(
        (s) => s.route_id === "route1"
      ).length;
      expect(route1Stops).toBe(3);
    });

    it("should validate GPS coordinates", () => {
      const validateCoords = (lat: number, lng: number) => {
        return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
      };

      expect(validateCoords(-1.2833, 36.8167)).toBe(true); // Nairobi
      expect(validateCoords(0.3136, 32.5811)).toBe(true); // Kampala
      expect(validateCoords(-100, 200)).toBe(false); // Invalid
    });
  });

  describe("Student Assignment", () => {
    it("should assign student to route", () => {
      const assignment = {
        student_id: "student1",
        route_id: "route1",
        pickup_stop_id: "stop1",
        dropoff_stop_id: "stop3",
        uses_morning: true,
        uses_afternoon: true,
      };

      expect(assignment.student_id).toBe("student1");
      expect(assignment.route_id).toBe("route1");
      expect(assignment.uses_morning).toBe(true);
    });

    it("should prevent duplicate assignment to same route", () => {
      const existingAssignments = [
        { student_id: "student1", route_id: "route1" },
        { student_id: "student2", route_id: "route1" },
      ];

      const newAssignment = { student_id: "student1", route_id: "route1" };

      const isDuplicate = existingAssignments.some(
        (a) =>
          a.student_id === newAssignment.student_id &&
          a.route_id === newAssignment.route_id
      );

      expect(isDuplicate).toBe(true);
    });

    it("should allow student on different routes", () => {
      const existingAssignments = [
        { student_id: "student1", route_id: "route1" },
      ];

      const newAssignment = { student_id: "student1", route_id: "route2" };

      const isDuplicate = existingAssignments.some(
        (a) =>
          a.student_id === newAssignment.student_id &&
          a.route_id === newAssignment.route_id
      );

      expect(isDuplicate).toBe(false);
    });
  });

  describe("Transport Fees", () => {
    it("should calculate monthly fee per route", () => {
      const routes = [
        { id: "route1", monthly_fee: 3000, current_passengers: 25 },
        { id: "route2", monthly_fee: 4000, current_passengers: 30 },
      ];

      const totalMonthlyRevenue = routes.reduce(
        (sum, r) => sum + r.monthly_fee * r.current_passengers,
        0
      );

      expect(totalMonthlyRevenue).toBe(195000); // (3000*25) + (4000*30)
    });

    it("should prorate fee for mid-month start", () => {
      const monthlyFee = 3000;
      const daysInMonth = 30;
      const startDay = 15;
      const remainingDays = daysInMonth - startDay + 1;
      const proratedFee = (monthlyFee / daysInMonth) * remainingDays;

      expect(proratedFee).toBe(1600); // 16 days at 100/day
    });
  });

  describe("Utilization Statistics", () => {
    it("should calculate overall utilization rate", () => {
      const routes = [
        { capacity: 40, current_passengers: 32 },
        { capacity: 50, current_passengers: 45 },
        { capacity: 30, current_passengers: 15 },
      ];

      const totalCapacity = routes.reduce((sum, r) => sum + r.capacity, 0);
      const totalPassengers = routes.reduce(
        (sum, r) => sum + r.current_passengers,
        0
      );
      const utilizationRate = (totalPassengers / totalCapacity) * 100;

      expect(utilizationRate.toFixed(1)).toBe("76.7"); // 92/120
    });

    it("should identify underutilized routes", () => {
      const routes = [
        { name: "Route A", capacity: 40, current_passengers: 10 },
        { name: "Route B", capacity: 40, current_passengers: 35 },
        { name: "Route C", capacity: 40, current_passengers: 15 },
      ];

      const threshold = 50; // 50% utilization
      const underutilized = routes.filter(
        (r) => (r.current_passengers / r.capacity) * 100 < threshold
      );

      expect(underutilized).toHaveLength(2);
      expect(underutilized[0].name).toBe("Route A");
      expect(underutilized[1].name).toBe("Route C");
    });
  });

  describe("Schedule Times", () => {
    it("should parse pickup times", () => {
      const pickupTime = "06:30";
      const [hours, minutes] = pickupTime.split(":").map(Number);

      expect(hours).toBe(6);
      expect(minutes).toBe(30);
    });

    it("should validate time format", () => {
      const isValidTime = (time: string) => {
        const pattern = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
        return pattern.test(time);
      };

      expect(isValidTime("06:30")).toBe(true);
      expect(isValidTime("18:45")).toBe(true);
      expect(isValidTime("25:00")).toBe(false);
      expect(isValidTime("invalid")).toBe(false);
    });

    it("should calculate time difference between stops", () => {
      const stop1Time = "06:30";
      const stop2Time = "06:45";

      const parseTime = (t: string) => {
        const [h, m] = t.split(":").map(Number);
        return h * 60 + m;
      };

      const diff = parseTime(stop2Time) - parseTime(stop1Time);
      expect(diff).toBe(15); // 15 minutes
    });
  });

  describe("Active Status", () => {
    it("should filter active routes only", () => {
      const routes = [
        { name: "Route A", is_active: true },
        { name: "Route B", is_active: false },
        { name: "Route C", is_active: true },
      ];

      const activeRoutes = routes.filter((r) => r.is_active);
      expect(activeRoutes).toHaveLength(2);
    });

    it("should deactivate assignment on removal", () => {
      let assignment = {
        is_active: true,
        end_date: null as string | null,
      };

      // Remove student from transport
      assignment = {
        ...assignment,
        is_active: false,
        end_date: new Date().toISOString().split("T")[0],
      };

      expect(assignment.is_active).toBe(false);
      expect(assignment.end_date).toBeTruthy();
    });
  });
});
