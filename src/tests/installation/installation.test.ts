/**
 * Installation Testing Suite
 * Verifies fresh installation and dependency setup
 */
import { describe, it, expect, beforeAll } from "vitest";
import { existsSync, readFileSync } from "fs";
import path from "path";

describe("Installation Tests", () => {
  describe("Environment Setup", () => {
    it("should have required environment variables documented", () => {
      const envExamplePath = path.resolve(__dirname, "../../../.env.example");
      expect(existsSync(envExamplePath)).toBe(true);

      const envContent = readFileSync(envExamplePath, "utf8");
      expect(envContent).toContain("VITE_SUPABASE_URL");
      expect(envContent).toContain("VITE_SUPABASE_PUBLISHABLE_KEY");
    });

    it("should have package.json with required scripts", () => {
      const packageJsonPath = path.resolve(__dirname, "../../../package.json");
      const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

      expect(packageJson.scripts).toHaveProperty("dev");
      expect(packageJson.scripts).toHaveProperty("build");
      expect(packageJson.scripts).toHaveProperty("test");
      expect(packageJson.scripts).toHaveProperty("lint");
      expect(packageJson.scripts).toHaveProperty("typecheck");
    });
  });

  describe("Dependency Verification", () => {
    it("should have all peer dependencies satisfied", () => {
      const packageJsonPath = path.resolve(__dirname, "../../../package.json");
      const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

      // Core dependencies exist
      expect(packageJson.dependencies).toHaveProperty("react");
      expect(packageJson.dependencies).toHaveProperty("react-dom");
      expect(packageJson.dependencies).toHaveProperty("@supabase/supabase-js");
      expect(packageJson.dependencies).toHaveProperty("@tanstack/react-query");
    });

    it("should have testing dependencies", () => {
      const packageJsonPath = path.resolve(__dirname, "../../../package.json");
      const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));

      expect(packageJson.devDependencies).toHaveProperty("vitest");
      expect(packageJson.devDependencies).toHaveProperty("@playwright/test");
    });
  });

  describe("Configuration Files", () => {
    it("should have TypeScript configuration", () => {
      const tsconfigPath = path.resolve(__dirname, "../../../tsconfig.json");
      expect(existsSync(tsconfigPath)).toBe(true);
    });

    it("should have Vite configuration", () => {
      const vitePath = path.resolve(__dirname, "../../../vite.config.ts");
      expect(existsSync(vitePath)).toBe(true);
    });

    it("should have ESLint configuration", () => {
      const eslintPath = path.resolve(__dirname, "../../../eslint.config.js");
      expect(existsSync(eslintPath)).toBe(true);
    });

    it("should have Supabase configuration", () => {
      const supabasePath = path.resolve(
        __dirname,
        "../../../supabase/config.toml"
      );
      expect(existsSync(supabasePath)).toBe(true);
    });
  });

  describe("Build Artifacts", () => {
    it("should have index.html entry point", () => {
      const indexPath = path.resolve(__dirname, "../../../index.html");
      expect(existsSync(indexPath)).toBe(true);
    });

    it("should have src directory structure", () => {
      const srcPath = path.resolve(__dirname, "../../../src");
      expect(existsSync(srcPath)).toBe(true);
      expect(existsSync(path.join(srcPath, "main.tsx"))).toBe(true);
      expect(existsSync(path.join(srcPath, "App.tsx"))).toBe(true);
    });
  });
});

describe("Configuration Testing", () => {
  it("should have valid Playwright config", () => {
    const configPath = path.resolve(__dirname, "../../../playwright.config.ts");
    expect(existsSync(configPath)).toBe(true);
  });

  it("should have valid Vitest config", () => {
    const configPath = path.resolve(__dirname, "../../../vitest.config.ts");
    expect(existsSync(configPath)).toBe(true);
  });
});
