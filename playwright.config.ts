import { defineConfig, devices } from "@playwright/test";

// Uses the Chrome that is installed on the machine (set CHROME_PATH to override).
const executablePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173/learning-app/",
    ...devices["Desktop Chrome"],
    viewport: { width: 1366, height: 768 },
    launchOptions: { executablePath, args: ["--no-sandbox"] },
    serviceWorkers: "allow",
  },
  webServer: {
    command: "npm run build && npm run preview",
    url: "http://localhost:4173/learning-app/",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
