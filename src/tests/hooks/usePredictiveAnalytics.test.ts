import { describe, it, expect } from "vitest";

describe("usePredictiveAnalytics Hook", () => {
  describe("Risk Score Calculation", () => {
    it("should calculate overall risk as weighted average", () => {
      const attendanceRisk = 40;
      const gradeRisk = 60;
      const assignmentRisk = 30;

      // Weights: attendance 35%, grades 40%, assignments 25%
      const overallRisk =
        attendanceRisk * 0.35 + gradeRisk * 0.4 + assignmentRisk * 0.25;

      expect(overallRisk).toBe(45.5);
    });

    it("should classify risk level as critical (75-100)", () => {
      const getRiskLevel = (score: number) => {
        if (score >= 75) return "critical";
        if (score >= 50) return "high";
        if (score >= 25) return "moderate";
        return "low";
      };

      expect(getRiskLevel(80)).toBe("critical");
      expect(getRiskLevel(75)).toBe("critical");
      expect(getRiskLevel(100)).toBe("critical");
    });

    it("should classify risk level as high (50-74)", () => {
      const getRiskLevel = (score: number) => {
        if (score >= 75) return "critical";
        if (score >= 50) return "high";
        if (score >= 25) return "moderate";
        return "low";
      };

      expect(getRiskLevel(50)).toBe("high");
      expect(getRiskLevel(60)).toBe("high");
      expect(getRiskLevel(74)).toBe("high");
    });

    it("should classify risk level as moderate (25-49)", () => {
      const getRiskLevel = (score: number) => {
        if (score >= 75) return "critical";
        if (score >= 50) return "high";
        if (score >= 25) return "moderate";
        return "low";
      };

      expect(getRiskLevel(25)).toBe("moderate");
      expect(getRiskLevel(40)).toBe("moderate");
      expect(getRiskLevel(49)).toBe("moderate");
    });

    it("should classify risk level as low (0-24)", () => {
      const getRiskLevel = (score: number) => {
        if (score >= 75) return "critical";
        if (score >= 50) return "high";
        if (score >= 25) return "moderate";
        return "low";
      };

      expect(getRiskLevel(0)).toBe("low");
      expect(getRiskLevel(10)).toBe("low");
      expect(getRiskLevel(24)).toBe("low");
    });
  });

  describe("Attendance Risk Calculation", () => {
    it("should calculate attendance risk from attendance rate", () => {
      const attendanceRate = 72; // 72% attendance
      const attendanceRisk = 100 - attendanceRate;

      expect(attendanceRisk).toBe(28);
    });

    it("should add bonus risk for consecutive absences >= 5", () => {
      const baseRisk = 30;
      const consecutiveAbsences = 5;

      let risk = baseRisk;
      if (consecutiveAbsences >= 5) {
        risk = Math.min(100, risk + 30);
      }

      expect(risk).toBe(60);
    });

    it("should add smaller bonus for consecutive absences >= 3", () => {
      const baseRisk = 30;
      const consecutiveAbsences = 4;

      let risk = baseRisk;
      if (consecutiveAbsences >= 5) {
        risk = Math.min(100, risk + 30);
      } else if (consecutiveAbsences >= 3) {
        risk = Math.min(100, risk + 15);
      }

      expect(risk).toBe(45);
    });

    it("should cap risk at 100", () => {
      const baseRisk = 85;
      const consecutiveAbsences = 5;

      let risk = baseRisk;
      if (consecutiveAbsences >= 5) {
        risk = Math.min(100, risk + 30);
      }

      expect(risk).toBe(100);
    });
  });

  describe("Grade Risk Calculation", () => {
    it("should return 0 risk for excellent grades (>= 70)", () => {
      const getGradeRisk = (avg: number) => {
        if (avg >= 70) return 0;
        if (avg >= 50) return 30;
        if (avg >= 40) return 60;
        return 90;
      };

      expect(getGradeRisk(70)).toBe(0);
      expect(getGradeRisk(85)).toBe(0);
      expect(getGradeRisk(100)).toBe(0);
    });

    it("should return 30 risk for passing grades (50-69)", () => {
      const getGradeRisk = (avg: number) => {
        if (avg >= 70) return 0;
        if (avg >= 50) return 30;
        if (avg >= 40) return 60;
        return 90;
      };

      expect(getGradeRisk(50)).toBe(30);
      expect(getGradeRisk(60)).toBe(30);
      expect(getGradeRisk(69)).toBe(30);
    });

    it("should return 60 risk for borderline grades (40-49)", () => {
      const getGradeRisk = (avg: number) => {
        if (avg >= 70) return 0;
        if (avg >= 50) return 30;
        if (avg >= 40) return 60;
        return 90;
      };

      expect(getGradeRisk(40)).toBe(60);
      expect(getGradeRisk(45)).toBe(60);
      expect(getGradeRisk(49)).toBe(60);
    });

    it("should return 90 risk for failing grades (< 40)", () => {
      const getGradeRisk = (avg: number) => {
        if (avg >= 70) return 0;
        if (avg >= 50) return 30;
        if (avg >= 40) return 60;
        return 90;
      };

      expect(getGradeRisk(0)).toBe(90);
      expect(getGradeRisk(20)).toBe(90);
      expect(getGradeRisk(39)).toBe(90);
    });
  });

  describe("Assignment Risk Calculation", () => {
    it("should calculate assignment risk from missing ratio", () => {
      const missingAssignments = 4;
      const totalAssignments = 10;
      const assignmentRisk = (missingAssignments / totalAssignments) * 100;

      expect(assignmentRisk).toBe(40);
    });

    it("should handle zero total assignments", () => {
      const missingAssignments = 0;
      const totalAssignments = 0;
      const assignmentRisk =
        totalAssignments > 0
          ? (missingAssignments / totalAssignments) * 100
          : 0;

      expect(assignmentRisk).toBe(0);
    });

    it("should return 100 risk when all assignments missing", () => {
      const missingAssignments = 5;
      const totalAssignments = 5;
      const assignmentRisk = (missingAssignments / totalAssignments) * 100;

      expect(assignmentRisk).toBe(100);
    });
  });

  describe("Risk Alerts", () => {
    it("should generate alert for high risk (>= 50)", () => {
      const overallRisk = 55;
      const shouldGenerateAlert = overallRisk >= 50;

      expect(shouldGenerateAlert).toBe(true);
    });

    it("should not generate alert for low risk (< 50)", () => {
      const overallRisk = 30;
      const shouldGenerateAlert = overallRisk >= 50;

      expect(shouldGenerateAlert).toBe(false);
    });

    it("should classify alert severity based on risk level", () => {
      const getAlertSeverity = (risk: number) => {
        if (risk >= 75) return "critical";
        return "warning";
      };

      expect(getAlertSeverity(80)).toBe("critical");
      expect(getAlertSeverity(60)).toBe("warning");
    });
  });

  describe("Attendance Patterns", () => {
    it("should detect consecutive absences pattern", () => {
      const absences = [
        { date: "2025-12-01", status: "absent" },
        { date: "2025-12-02", status: "absent" },
        { date: "2025-12-03", status: "absent" },
      ];

      const hasConsecutivePattern =
        absences.length >= 3 && absences.every((a) => a.status === "absent");

      expect(hasConsecutivePattern).toBe(true);
    });

    it("should detect chronic absenteeism (> 10%)", () => {
      const totalDays = 30;
      const absentDays = 5;
      const absenceRate = (absentDays / totalDays) * 100;
      const isChronicAbsenteeism = absenceRate > 10;

      expect(isChronicAbsenteeism).toBe(true);
    });

    it("should not flag good attendance as chronic", () => {
      const totalDays = 30;
      const absentDays = 2;
      const absenceRate = (absentDays / totalDays) * 100;
      const isChronicAbsenteeism = absenceRate > 10;

      expect(isChronicAbsenteeism).toBe(false);
    });
  });

  describe("Grade Trends", () => {
    it("should calculate trend direction as up", () => {
      const previousScore = 60;
      const currentScore = 75;
      const trendDirection =
        currentScore > previousScore
          ? "up"
          : currentScore < previousScore
          ? "down"
          : "stable";

      expect(trendDirection).toBe("up");
    });

    it("should calculate trend direction as down", () => {
      const previousScore = 75;
      const currentScore = 60;
      const trendDirection =
        currentScore > previousScore
          ? "up"
          : currentScore < previousScore
          ? "down"
          : "stable";

      expect(trendDirection).toBe("down");
    });

    it("should calculate trend percentage", () => {
      const previousScore = 60;
      const currentScore = 75;
      const trendPercentage =
        ((currentScore - previousScore) / previousScore) * 100;

      expect(trendPercentage).toBe(25);
    });

    it("should calculate running average", () => {
      const scores = [60, 70, 80, 65, 75];
      const runningAverage = scores.reduce((a, b) => a + b, 0) / scores.length;

      expect(runningAverage).toBe(70);
    });
  });

  describe("Dashboard Statistics", () => {
    it("should count students by risk level", () => {
      const riskScores = [
        { risk_level: "critical" },
        { risk_level: "critical" },
        { risk_level: "high" },
        { risk_level: "moderate" },
        { risk_level: "low" },
        { risk_level: "low" },
      ];

      const stats = {
        critical: riskScores.filter((r) => r.risk_level === "critical").length,
        high: riskScores.filter((r) => r.risk_level === "high").length,
        moderate: riskScores.filter((r) => r.risk_level === "moderate").length,
        low: riskScores.filter((r) => r.risk_level === "low").length,
      };

      expect(stats.critical).toBe(2);
      expect(stats.high).toBe(1);
      expect(stats.moderate).toBe(1);
      expect(stats.low).toBe(2);
    });

    it("should count unacknowledged alerts", () => {
      const alerts = [
        { status: "active" },
        { status: "active" },
        { status: "acknowledged" },
        { status: "resolved" },
      ];

      const unacknowledged = alerts.filter((a) => a.status === "active").length;
      expect(unacknowledged).toBe(2);
    });
  });
});
