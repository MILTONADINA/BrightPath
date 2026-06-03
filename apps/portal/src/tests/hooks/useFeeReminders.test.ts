import { describe, it, expect } from "vitest";

describe("useFeeReminders Hook", () => {
  describe("Reminder Rule Triggers", () => {
    it("should identify days before due trigger", () => {
      const rule = {
        trigger_type: "days_before_due",
        trigger_days: 7,
      };

      const dueDate = new Date("2025-12-15");
      const today = new Date("2025-12-08");
      const daysDiff = Math.ceil(
        (dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );

      const shouldTrigger =
        rule.trigger_type === "days_before_due" &&
        daysDiff === rule.trigger_days;

      expect(shouldTrigger).toBe(true);
    });

    it("should identify days after due trigger", () => {
      const rule = {
        trigger_type: "days_after_due",
        trigger_days: 3,
      };

      const dueDate = new Date("2025-12-05");
      const today = new Date("2025-12-08");
      const daysDiff = Math.ceil(
        (today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      const shouldTrigger =
        rule.trigger_type === "days_after_due" &&
        daysDiff === rule.trigger_days;

      expect(shouldTrigger).toBe(true);
    });

    it("should identify on due date trigger", () => {
      const rule = {
        trigger_type: "on_due_date",
        trigger_days: 0,
      };

      const dueDate = new Date("2025-12-08");
      const today = new Date("2025-12-08");

      const shouldTrigger =
        rule.trigger_type === "on_due_date" &&
        dueDate.toDateString() === today.toDateString();

      expect(shouldTrigger).toBe(true);
    });
  });

  describe("Amount Due Filter", () => {
    it("should filter by minimum amount due", () => {
      const minAmountDue = 5000;
      const invoices = [
        { id: "1", balance: 10000 },
        { id: "2", balance: 3000 },
        { id: "3", balance: 7500 },
        { id: "4", balance: 0 },
      ];

      const eligible = invoices.filter((inv) => inv.balance >= minAmountDue);

      expect(eligible).toHaveLength(2);
      expect(eligible[0].id).toBe("1");
      expect(eligible[1].id).toBe("3");
    });

    it("should include all invoices when min is 0", () => {
      const minAmountDue = 0;
      const invoices = [
        { id: "1", balance: 10000 },
        { id: "2", balance: 100 },
        { id: "3", balance: 0 },
      ];

      const eligible = invoices.filter((inv) => inv.balance >= minAmountDue);

      expect(eligible).toHaveLength(3);
    });
  });

  describe("Channel Selection", () => {
    it("should support multiple channels", () => {
      const channels = ["email", "sms", "whatsapp"];

      expect(channels).toContain("email");
      expect(channels).toContain("sms");
      expect(channels).toContain("whatsapp");
    });

    it("should validate channel values", () => {
      const validChannels = ["email", "sms", "whatsapp"];
      const channel = "email";

      expect(validChannels).toContain(channel);
    });

    it("should reject invalid channels", () => {
      const validChannels = ["email", "sms", "whatsapp"];
      const channel = "telegram";

      expect(validChannels).not.toContain(channel);
    });
  });

  describe("Reminder Logs", () => {
    it("should track reminder status transitions", () => {
      const validStatuses = ["pending", "sent", "delivered", "failed", "read"];
      const statuses = ["pending", "sent", "delivered"];

      statuses.forEach((status) => {
        expect(validStatuses).toContain(status);
      });
    });

    it("should prevent duplicate reminders on same day", () => {
      const existingLogs = [
        {
          rule_id: "rule1",
          invoice_id: "inv1",
          created_at: "2025-12-08T10:00:00Z",
        },
      ];

      const newLog = {
        rule_id: "rule1",
        invoice_id: "inv1",
        created_at: "2025-12-08T15:00:00Z",
      };

      const isDuplicate = existingLogs.some(
        (log) =>
          log.rule_id === newLog.rule_id &&
          log.invoice_id === newLog.invoice_id &&
          log.created_at.split("T")[0] === newLog.created_at.split("T")[0]
      );

      expect(isDuplicate).toBe(true);
    });

    it("should allow reminders on different days", () => {
      const existingLogs = [
        {
          rule_id: "rule1",
          invoice_id: "inv1",
          created_at: "2025-12-07T10:00:00Z",
        },
      ];

      const newLog = {
        rule_id: "rule1",
        invoice_id: "inv1",
        created_at: "2025-12-08T10:00:00Z",
      };

      const isDuplicate = existingLogs.some(
        (log) =>
          log.rule_id === newLog.rule_id &&
          log.invoice_id === newLog.invoice_id &&
          log.created_at.split("T")[0] === newLog.created_at.split("T")[0]
      );

      expect(isDuplicate).toBe(false);
    });
  });

  describe("Message Templates", () => {
    it("should substitute template variables", () => {
      const template =
        "Dear {{parent_name}}, your payment of {{amount}} is due on {{due_date}}.";
      const variables = {
        parent_name: "John Doe",
        amount: "KES 15,000",
        due_date: "December 15, 2025",
      };

      let message = template;
      Object.entries(variables).forEach(([key, value]) => {
        message = message.replace(`{{${key}}}`, value);
      });

      expect(message).toBe(
        "Dear John Doe, your payment of KES 15,000 is due on December 15, 2025."
      );
    });

    it("should extract template variables", () => {
      const template =
        "Hello {{student_name}}, balance: {{balance}}, class: {{class_name}}";
      const variablePattern = /\{\{(\w+)\}\}/g;
      const variables = [...template.matchAll(variablePattern)].map(
        (m) => m[1]
      );

      expect(variables).toContain("student_name");
      expect(variables).toContain("balance");
      expect(variables).toContain("class_name");
      expect(variables).toHaveLength(3);
    });

    it("should validate template category", () => {
      const validCategories = [
        "fee_reminder",
        "attendance",
        "grade_release",
        "general",
        "emergency",
      ];
      const category = "fee_reminder";

      expect(validCategories).toContain(category);
    });
  });

  describe("Reminder Statistics", () => {
    it("should calculate monthly stats by status", () => {
      const logs = [
        { status: "sent" },
        { status: "delivered" },
        { status: "delivered" },
        { status: "failed" },
        { status: "pending" },
        { status: "read" },
      ];

      const stats = {
        total: logs.length,
        pending: logs.filter((l) => l.status === "pending").length,
        sent: logs.filter((l) => l.status === "sent").length,
        delivered: logs.filter((l) => l.status === "delivered").length,
        failed: logs.filter((l) => l.status === "failed").length,
        read: logs.filter((l) => l.status === "read").length,
      };

      expect(stats.total).toBe(6);
      expect(stats.pending).toBe(1);
      expect(stats.sent).toBe(1);
      expect(stats.delivered).toBe(2);
      expect(stats.failed).toBe(1);
      expect(stats.read).toBe(1);
    });

    it("should calculate delivery rate", () => {
      const sent = 80;
      const delivered = 72;
      const deliveryRate = (delivered / sent) * 100;

      expect(deliveryRate).toBe(90);
    });
  });

  describe("Rule Activation", () => {
    it("should toggle rule active status", () => {
      let rule = { id: "1", is_active: true };

      // Toggle off
      rule = { ...rule, is_active: false };
      expect(rule.is_active).toBe(false);

      // Toggle on
      rule = { ...rule, is_active: true };
      expect(rule.is_active).toBe(true);
    });

    it("should filter only active rules for processing", () => {
      const rules = [
        { id: "1", is_active: true },
        { id: "2", is_active: false },
        { id: "3", is_active: true },
      ];

      const activeRules = rules.filter((r) => r.is_active);

      expect(activeRules).toHaveLength(2);
    });
  });
});
