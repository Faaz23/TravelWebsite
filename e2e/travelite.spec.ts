import {test,expect} from "@playwright/test";
test("plan a trip, save a demo booking and persist it after reload",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"A journey to remember."})).toBeVisible();
  const departure=new Date();departure.setDate(departure.getDate()+5);
  await page.getByLabel("Departure",{exact:true}).fill(departure.toISOString().slice(0,10));
  await page.getByLabel("Travelers",{exact:true}).fill("2");
  await page.getByRole("button",{name:"Check itinerary & budget"}).click();
  await expect(page.getByText("Estimated total")).toBeVisible();
  await expect(page.locator(".total strong")).toHaveText(/1[,.]420/);
  await page.getByRole("button",{name:"Simulate booking"}).click();
  await expect(page.getByText("Demo booking saved. No reservation or payment was made.")).toBeVisible();
  await page.reload();
  await expect(page.locator("#trips").getByText("Demo booked (simulation)")).toBeVisible();
  await page.locator("#trips").getByRole("button",{name:"View",exact:true}).click();
  await expect(page.getByText("Estimated total")).toBeVisible();
  await page.locator("#trips").getByRole("button",{name:"Remove",exact:true}).click();
  await expect(page.getByText("No trips yet.")).toBeVisible();
});
test("filter catalogue, favorite destination, and restore favorite after reload",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Europe",exact:true}).click();
  await expect(page.locator(".destination-card")).toHaveCount(1);
  await page.getByRole("button",{name:"Save Paris from favorites"}).click();
  await page.reload();
  await page.getByRole("button",{name:"♥ Saved"}).click();
  await expect(page.locator(".destination-card")).toHaveCount(1);
  await expect(page.getByRole("heading",{name:"Paris",exact:true})).toBeVisible();
  await page.getByLabel("Search destinations").fill("no matches");
  await expect(page.getByText("No destinations match.")).toBeVisible();
});
test("responsive layout contains no horizontal overflow",async({page})=>{
  await page.goto("/");
  const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client+1);
});
