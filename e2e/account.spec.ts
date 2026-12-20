import {test,expect} from "@playwright/test";
import {randomUUID,randomBytes} from "node:crypto";
test("registration, profile, login across browsers and reservation ownership",async({page,browser})=>{
  const username="demo_"+randomUUID().replaceAll("-","").slice(0,18);
  const password=randomBytes(18).toString("hex");
  await page.goto("/account");
  await page.getByRole("button",{name:"Create account",exact:true}).click();
  await page.getByLabel("Username",{exact:true}).fill(username);
  await page.getByLabel("Display name",{exact:true}).fill("Demo traveler");
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.locator("form").getByRole("button",{name:"Create account",exact:true}).click();
  await expect(page.getByRole("heading",{name:"My profile"})).toBeVisible();
  await page.getByLabel("Display name",{exact:true}).fill("Travel tester");
  await page.getByRole("button",{name:"Save profile"}).click();
  await expect(page.getByText("Profile updated.")).toBeVisible();
  const cookies=await page.context().cookies();
  expect(cookies.find(c=>c.name==="travelite_account")?.httpOnly).toBe(true);
  const d=new Date();d.setDate(d.getDate()+5);
  const search={kind:"flight",from:"BER",to:"CDG",departure:d.toISOString().slice(0,10),tripType:"one-way",cabin:"economy",travelers:1};
  const found=await page.request.post("/api/search",{data:search});
  const offer=(await found.json()).offers[0];
  const made=await page.request.post("/api/bookings",{data:{search,offerId:offer.id,paymentMethod:"demo",requestId:randomUUID()}});
  expect(made.status()).toBe(201);
  const id=(await made.json()).booking.id;
  const other=await browser.newContext();
  try{
    const base="http://127.0.0.1:3100";
    expect((await (await other.request.get(base+"/api/bookings")).json()).bookings).toHaveLength(0);
    const rejected=await other.request.patch(base+"/api/bookings",{data:{id,action:"cancel"}});
    expect(rejected.status()).toBe(404);
    const login=await other.request.post(base+"/api/account",{data:{action:"login",username,password}});
    expect(login.status()).toBe(200);
    expect((await (await other.request.get(base+"/api/bookings")).json()).bookings[0].id).toBe(id);
    expect((await (await other.request.get(base+"/api/account")).json()).account.displayName).toBe("Travel tester");
    const cross=await other.request.post(base+"/api/account",{headers:{origin:"https://example.invalid"},data:{action:"logout"}});
    expect(cross.status()).toBe(403);
  }finally{await other.close();}
  await page.getByRole("button",{name:"Sign out"}).click();
  await expect(page.getByText("Signed out.")).toBeVisible();
  expect((await (await page.request.get("/api/bookings")).json()).bookings).toHaveLength(0);
});

test("German UI persists across pages and can switch back",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"DE",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Plane deine Reise"})).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang","de");
  await page.getByRole("link",{name:"Konto",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Dein Travelite-Konto"})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading",{name:"Dein Travelite-Konto"})).toBeVisible();
  await page.getByRole("button",{name:"EN",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your Travelite account"})).toBeVisible();
});
test("OpenAPI docs and safe example work",async({page})=>{
  const json=await page.request.get("/openapi.json");
  expect((await json.json()).openapi).toBe("3.1.0");
  await page.goto("/docs");
  await expect(page.getByRole("heading",{name:"API documentation"})).toBeVisible();
  await page.getByRole("button",{name:"Run example"}).click();
  await expect(page.locator(".api-example pre")).toContainText('"total": 710');
});
