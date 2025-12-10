/**
 * Load Testing Configuration & Scripts
 *
 * Simulates African network conditions and concurrent user load
 * for performance testing and bottleneck identification.
 */

import { chromium, Browser, Page, BrowserContext } from "@playwright/test";

// ============================================
// Network Condition Profiles
// ============================================

export const NETWORK_PROFILES = {
  // Kenya - Good 4G
  kenya_4g: {
    name: "Kenya 4G (Urban)",
    downloadThroughput: (10 * 1024 * 1024) / 8, // 10 Mbps
    uploadThroughput: (5 * 1024 * 1024) / 8, // 5 Mbps
    latency: 50,
  },

  // Kenya - Poor 3G
  kenya_3g: {
    name: "Kenya 3G (Rural)",
    downloadThroughput: (1.5 * 1024 * 1024) / 8, // 1.5 Mbps
    uploadThroughput: (0.5 * 1024 * 1024) / 8, // 500 Kbps
    latency: 200,
  },

  // Tanzania - 2G
  tanzania_2g: {
    name: "Tanzania 2G",
    downloadThroughput: (256 * 1024) / 8, // 256 Kbps
    uploadThroughput: (128 * 1024) / 8, // 128 Kbps
    latency: 800,
  },

  // Uganda - Unstable
  uganda_unstable: {
    name: "Uganda Unstable",
    downloadThroughput: (512 * 1024) / 8, // 512 Kbps
    uploadThroughput: (256 * 1024) / 8, // 256 Kbps
    latency: 500,
    packetLoss: 5, // 5% packet loss
  },

  // Rwanda - Good
  rwanda_good: {
    name: "Rwanda 4G",
    downloadThroughput: (15 * 1024 * 1024) / 8, // 15 Mbps
    uploadThroughput: (8 * 1024 * 1024) / 8, // 8 Mbps
    latency: 30,
  },

  // Offline - No connectivity
  offline: {
    name: "Offline",
    downloadThroughput: 0,
    uploadThroughput: 0,
    latency: 0,
    offline: true,
  },
};

export type NetworkProfile = keyof typeof NETWORK_PROFILES;

// ============================================
// User Behavior Scenarios
// ============================================

export interface UserScenario {
  name: string;
  role: "teacher" | "parent" | "student" | "admin";
  actions: UserAction[];
  weight: number; // Percentage of users following this scenario
}

export interface UserAction {
  name: string;
  url?: string;
  action: (page: Page) => Promise<void>;
  thinkTime?: number; // milliseconds to wait after action
}

export const USER_SCENARIOS: UserScenario[] = [
  {
    name: "Teacher Taking Attendance",
    role: "teacher",
    weight: 30,
    actions: [
      {
        name: "Login",
        action: async (page) => {
          await page.goto("/login");
          await page.fill('input[type="email"]', "teacher@demo.school");
          await page.fill('input[type="password"]', "demo123");
          await page.click('button[type="submit"]');
          await page.waitForURL("**/teacher/**");
        },
        thinkTime: 2000,
      },
      {
        name: "Navigate to attendance",
        action: async (page) => {
          await page.click('a[href*="attendance"]');
          await page.waitForLoadState("networkidle");
        },
        thinkTime: 3000,
      },
      {
        name: "Mark attendance",
        action: async (page) => {
          // Mark 5 students present
          const checkboxes = await page.locator('input[type="checkbox"]').all();
          for (let i = 0; i < Math.min(5, checkboxes.length); i++) {
            await checkboxes[i].check();
            await page.waitForTimeout(200);
          }
        },
        thinkTime: 1000,
      },
      {
        name: "Submit attendance",
        action: async (page) => {
          await page.click('button:has-text("Submit")');
          await page.waitForResponse((r) => r.url().includes("attendance"));
        },
      },
    ],
  },
  {
    name: "Parent Checking Grades",
    role: "parent",
    weight: 40,
    actions: [
      {
        name: "Login",
        action: async (page) => {
          await page.goto("/login");
          await page.fill('input[type="email"]', "parent@demo.school");
          await page.fill('input[type="password"]', "demo123");
          await page.click('button[type="submit"]');
          await page.waitForURL("**/parent/**");
        },
        thinkTime: 2000,
      },
      {
        name: "View grades",
        action: async (page) => {
          await page.click('a[href*="grades"]');
          await page.waitForLoadState("networkidle");
        },
        thinkTime: 5000,
      },
      {
        name: "View report card",
        action: async (page) => {
          await page.click('button:has-text("View Report")');
          await page.waitForTimeout(2000);
        },
        thinkTime: 3000,
      },
    ],
  },
  {
    name: "Student Submitting Assignment",
    role: "student",
    weight: 20,
    actions: [
      {
        name: "Login",
        action: async (page) => {
          await page.goto("/login");
          await page.fill('input[type="email"]', "student@demo.school");
          await page.fill('input[type="password"]', "demo123");
          await page.click('button[type="submit"]');
          await page.waitForURL("**/student/**");
        },
        thinkTime: 2000,
      },
      {
        name: "View assignments",
        action: async (page) => {
          await page.click('a[href*="assignments"]');
          await page.waitForLoadState("networkidle");
        },
        thinkTime: 3000,
      },
      {
        name: "Open assignment",
        action: async (page) => {
          await page.click(".assignment-card >> nth=0");
          await page.waitForLoadState("networkidle");
        },
        thinkTime: 5000,
      },
      {
        name: "Type answer",
        action: async (page) => {
          await page.fill("textarea", "This is my assignment submission...");
        },
        thinkTime: 10000,
      },
      {
        name: "Submit",
        action: async (page) => {
          await page.click('button:has-text("Submit")');
          await page.waitForResponse((r) => r.url().includes("submit"));
        },
      },
    ],
  },
  {
    name: "Admin Viewing Dashboard",
    role: "admin",
    weight: 10,
    actions: [
      {
        name: "Login",
        action: async (page) => {
          await page.goto("/login");
          await page.fill('input[type="email"]', "admin@demo.school");
          await page.fill('input[type="password"]', "demo123");
          await page.click('button[type="submit"]');
          await page.waitForURL("**/admin/**");
        },
        thinkTime: 2000,
      },
      {
        name: "View dashboard",
        action: async (page) => {
          await page.waitForLoadState("networkidle");
        },
        thinkTime: 5000,
      },
      {
        name: "View students",
        action: async (page) => {
          await page.click('a[href*="students"]');
          await page.waitForLoadState("networkidle");
        },
        thinkTime: 3000,
      },
      {
        name: "Search student",
        action: async (page) => {
          await page.fill('input[placeholder*="Search"]', "John");
          await page.waitForTimeout(1000);
        },
        thinkTime: 2000,
      },
    ],
  },
];

// ============================================
// Load Test Runner
// ============================================

export interface LoadTestConfig {
  baseUrl: string;
  concurrentUsers: number;
  rampUpTime: number; // seconds
  testDuration: number; // seconds
  networkProfile: NetworkProfile;
  scenarios: UserScenario[];
}

export interface LoadTestResult {
  startTime: Date;
  endTime: Date;
  totalRequests: number;
  failedRequests: number;
  avgResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  maxResponseTime: number;
  requestsPerSecond: number;
  errors: string[];
}

export class LoadTestRunner {
  private browser: Browser | null = null;
  private contexts: BrowserContext[] = [];
  private responseTimes: number[] = [];
  private errors: string[] = [];
  private totalRequests = 0;
  private failedRequests = 0;

  async initialize() {
    this.browser = await chromium.launch({ headless: true });
  }

  async runLoadTest(config: LoadTestConfig): Promise<LoadTestResult> {
    if (!this.browser) await this.initialize();

    const startTime = new Date();
    const networkConfig = NETWORK_PROFILES[config.networkProfile];

    // Ramp up users
    const usersPerSecond = config.concurrentUsers / config.rampUpTime;
    const userPromises: Promise<void>[] = [];

    for (let i = 0; i < config.concurrentUsers; i++) {
      const delay = (i / usersPerSecond) * 1000;
      const scenario = this.selectScenario(config.scenarios);

      userPromises.push(
        this.runUserSession(
          config.baseUrl,
          scenario,
          networkConfig,
          config.testDuration,
          delay
        )
      );
    }

    await Promise.all(userPromises);

    const endTime = new Date();
    const duration = (endTime.getTime() - startTime.getTime()) / 1000;

    // Calculate results
    const sortedTimes = [...this.responseTimes].sort((a, b) => a - b);
    const p95Index = Math.floor(sortedTimes.length * 0.95);
    const p99Index = Math.floor(sortedTimes.length * 0.99);

    return {
      startTime,
      endTime,
      totalRequests: this.totalRequests,
      failedRequests: this.failedRequests,
      avgResponseTime:
        this.responseTimes.reduce((a, b) => a + b, 0) /
        this.responseTimes.length,
      p95ResponseTime: sortedTimes[p95Index] || 0,
      p99ResponseTime: sortedTimes[p99Index] || 0,
      maxResponseTime: Math.max(...this.responseTimes),
      requestsPerSecond: this.totalRequests / duration,
      errors: this.errors,
    };
  }

  private selectScenario(scenarios: UserScenario[]): UserScenario {
    const rand = Math.random() * 100;
    let cumulative = 0;

    for (const scenario of scenarios) {
      cumulative += scenario.weight;
      if (rand <= cumulative) return scenario;
    }

    return scenarios[0];
  }

  private async runUserSession(
    baseUrl: string,
    scenario: UserScenario,
    networkConfig: (typeof NETWORK_PROFILES)[NetworkProfile],
    duration: number,
    delay: number
  ) {
    await new Promise((resolve) => setTimeout(resolve, delay));

    const context = await this.browser!.newContext();
    this.contexts.push(context);

    // Set network conditions via CDP
    const cdpSession = await context.newCDPSession(await context.newPage());
    await cdpSession.send("Network.emulateNetworkConditions", {
      offline: networkConfig.offline || false,
      downloadThroughput: networkConfig.downloadThroughput,
      uploadThroughput: networkConfig.uploadThroughput,
      latency: networkConfig.latency,
    });

    const page = await context.newPage();
    const endTime = Date.now() + duration * 1000;

    try {
      while (Date.now() < endTime) {
        for (const action of scenario.actions) {
          if (Date.now() >= endTime) break;

          const start = Date.now();
          try {
            await action.action(page);
            this.totalRequests++;
            this.responseTimes.push(Date.now() - start);
          } catch (error) {
            this.totalRequests++;
            this.failedRequests++;
            this.errors.push(`${scenario.name}/${action.name}: ${error}`);
          }

          if (action.thinkTime) {
            await page.waitForTimeout(action.thinkTime);
          }
        }
      }
    } finally {
      await context.close();
    }
  }

  async cleanup() {
    for (const context of this.contexts) {
      await context.close().catch(() => {});
    }
    await this.browser?.close();
    this.browser = null;
    this.contexts = [];
  }
}

// ============================================
// CLI Runner
// ============================================

export async function runLoadTestCLI() {
  const runner = new LoadTestRunner();

  console.log("🚀 Starting BrightPath Load Test");
  console.log("================================\n");

  const configs: LoadTestConfig[] = [
    {
      baseUrl: process.env.TEST_URL || "http://localhost:5173",
      concurrentUsers: 50,
      rampUpTime: 30,
      testDuration: 120,
      networkProfile: "kenya_4g",
      scenarios: USER_SCENARIOS,
    },
    {
      baseUrl: process.env.TEST_URL || "http://localhost:5173",
      concurrentUsers: 25,
      rampUpTime: 30,
      testDuration: 120,
      networkProfile: "kenya_3g",
      scenarios: USER_SCENARIOS,
    },
    {
      baseUrl: process.env.TEST_URL || "http://localhost:5173",
      concurrentUsers: 10,
      rampUpTime: 30,
      testDuration: 60,
      networkProfile: "tanzania_2g",
      scenarios: USER_SCENARIOS,
    },
  ];

  for (const config of configs) {
    const profile = NETWORK_PROFILES[config.networkProfile];
    console.log(
      `\n📊 Test: ${config.concurrentUsers} users on ${profile.name}`
    );
    console.log("-------------------------------------------");

    try {
      const result = await runner.runLoadTest(config);

      console.log(
        `✅ Completed in ${(
          (result.endTime.getTime() - result.startTime.getTime()) /
          1000
        ).toFixed(1)}s`
      );
      console.log(`   Total Requests: ${result.totalRequests}`);
      console.log(
        `   Failed: ${result.failedRequests} (${(
          (result.failedRequests / result.totalRequests) *
          100
        ).toFixed(1)}%)`
      );
      console.log(`   Avg Response: ${result.avgResponseTime.toFixed(0)}ms`);
      console.log(`   P95 Response: ${result.p95ResponseTime.toFixed(0)}ms`);
      console.log(`   P99 Response: ${result.p99ResponseTime.toFixed(0)}ms`);
      console.log(`   RPS: ${result.requestsPerSecond.toFixed(1)}`);

      if (result.errors.length > 0) {
        console.log(`   ⚠️ Errors: ${result.errors.slice(0, 3).join(", ")}`);
      }
    } catch (error) {
      console.log(`❌ Test failed: ${error}`);
    }
  }

  await runner.cleanup();
  console.log("\n✨ Load testing complete");
}

// Run if executed directly
if (require.main === module) {
  runLoadTestCLI().catch(console.error);
}
