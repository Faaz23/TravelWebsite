import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
  testDir:"./e2e", fullyParallel:true, retries:0,
  use:{baseURL:"http://127.0.0.1:3100",trace:"retain-on-failure",launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}},
  webServer:{command:"npm run serve -- --hostname 127.0.0.1 --port 3100",url:"http://127.0.0.1:3100",reuseExistingServer:false,timeout:60000,env:{TRAVELITE_DB_PATH:join(tmpdir(),`travelite-e2e-${randomUUID()}.sqlite`),DATABASE_URL:"",TRAVELITE_PG_HOST:"",STRIPE_SECRET_KEY:"",STRIPE_WEBHOOK_SECRET:"",DUFFEL_ACCESS_TOKEN:"",DUFFEL_ENABLE_LIVE_SEARCH:"false"}},
  projects:[{name:"desktop",use:{...devices["Desktop Chrome"]}},{name:"mobile",use:{...devices["Pixel 7"]}}]
});
