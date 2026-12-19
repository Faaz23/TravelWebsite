import {test,expect} from "@playwright/test";
test("no-key flight search links to real travel providers, not fictional prices",async({page})=>{
  await page.goto("/travel");
  await expect(page.getByText("Direct search mode.",{exact:false})).toBeVisible();
  await page.getByRole("button",{name:"Search real flights"}).click();
  await expect(page.getByRole("heading",{name:"Your search is ready"})).toBeVisible();
  const link=page.getByRole("link",{name:"Open Skyscanner"});
  await expect(link).toBeVisible();
  const url=new URL((await link.getAttribute("href"))!);
  expect(url.hostname).toBe("www.skyscanner.net");
  expect(url.pathname).toContain("/ber/cdg/");
  await expect(page.locator(".offer-card")).toHaveCount(0);
  const w=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));expect(w.scroll).toBeLessThanOrEqual(w.client+1);
});
test("no-key hotel search carries destination and guests to booking provider",async({page})=>{
  await page.goto("/travel?type=hotel");
  await page.getByRole("button",{name:"Search real hotels"}).click();
  await expect(page.getByRole("heading",{name:"Your search is ready"})).toBeVisible();
  const link=page.getByRole("link",{name:"Open Booking.com"});
  const url=new URL((await link.getAttribute("href"))!);
  expect(url.hostname).toBe("www.booking.com");
  expect(url.searchParams.get("ss")).toBe("Paris, France");
  expect(url.searchParams.get("group_adults")).toBe("2");
  await expect(page.locator(".offer-card")).toHaveCount(0);
});
