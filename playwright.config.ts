import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
  testDir:"./e2e", fullyParallel:true, retries:0,
  use:{baseURL:"http://127.0.0.1:3100",trace:"retain-on-failure",launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}},
  webServer:{command:"npm run serve -- --hostname 127.0.0.1 --port 3100",url:"http://127.0.0.1:3100",reuseExistingServer:!process.env.CI,timeout:60000},
  projects:[{name:"desktop",use:{...devices["Desktop Chrome"]}},{name:"mobile",use:{...devices["Pixel 7"]}}]
});
