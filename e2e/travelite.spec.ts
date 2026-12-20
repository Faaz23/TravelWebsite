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
  await page.route("https://geocoding-api.open-meteo.com/**",route=>route.fulfill({json:{results:[]}}));
  await page.goto("/");
  await page.getByRole("button",{name:"Europe",exact:true}).click();
  await expect(page.locator(".destination-card")).toHaveCount(1);
  await page.getByRole("button",{name:"Save Paris from favorites"}).click();
  await page.reload();
  await page.getByRole("button",{name:"♥ Saved"}).click();
  await expect(page.locator(".destination-card")).toHaveCount(1);
  await expect(page.locator("#discover").getByRole("heading",{name:"Paris",exact:true})).toBeVisible();
  await page.getByLabel("Search destinations").fill("no matches");
  await expect(page.getByText("No destinations match.")).toBeVisible();
});
test("responsive layout contains no horizontal overflow",async({page})=>{
  await page.goto("/");
  const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client+1);
});

test("landmark map selects a destination and opens the existing planner",async({page})=>{
  await page.goto("/");
  const section=page.locator(".heritage-places");
  await expect(section.getByRole("heading",{name:"Places",exact:true})).toBeVisible();
  await section.getByRole("button",{name:"Show Sydney on map"}).click();
  await expect(section.getByRole("button",{name:"Show Sydney on map"})).toHaveAttribute("aria-pressed","true");
  await expect(section.locator(".place-preview h3")).toHaveText("Sydney");
  await section.getByRole("button",{name:"Plan a trip to Sydney"}).click();
  await expect(page.getByLabel("To",{exact:true})).toHaveValue("sydney");
  await section.getByRole("button",{name:"Paris",exact:true}).click();
  await section.getByRole("button",{name:"Explore destination",exact:true}).click();
  await expect(page.getByLabel("Search destinations")).toHaveValue("Paris");
  await expect(page.locator("#discover .destination-card")).toHaveCount(1);
});

test("worldwide city results support itinerary calculation and saved trips",async({page})=>{
  await page.route("https://geocoding-api.open-meteo.com/**",route=>route.fulfill({json:{results:[{id:3067696,name:"Prague",country:"Czechia",latitude:50.08,longitude:14.43,feature_code:"PPLC"}]}}));
  await page.goto("/");
  await page.getByLabel("Search destinations").fill("Prague");
  const card=page.locator("#discover .destination-card").filter({has:page.getByRole("heading",{name:"Prague",exact:true})});
  await expect(card).toBeVisible();
  await card.getByRole("button",{name:"Plan trip"}).click();
  await expect(page.getByLabel("To",{exact:true})).toHaveValue("geo-3067696");
  const departure=new Date();departure.setDate(departure.getDate()+5);
  await page.getByLabel("Departure",{exact:true}).fill(departure.toISOString().slice(0,10));
  await page.getByRole("button",{name:"Check itinerary & budget"}).click();
  await expect(page.locator("#estimate h2")).toContainText("Prague");
  await expect(page.locator(".total strong")).toHaveText(/750/);
  await page.getByRole("button",{name:"Save itinerary"}).click();
  await page.reload();
  await page.locator("#trips").getByRole("button",{name:"View",exact:true}).click();
  await expect(page.getByLabel("To",{exact:true})).toHaveValue("geo-3067696");
});

test("homepage reveals the map and destination section on scroll",async({page})=>{
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto("/");
  const heading=page.locator("#discover .section-heading");
  await expect(heading).toHaveAttribute("data-motion","waiting");
  await page.locator(".heritage-map").scrollIntoViewIfNeeded();
  await expect(page.locator(".heritage-map")).toHaveAttribute("data-motion","revealed");
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toHaveAttribute("data-motion","revealed");
  await expect(heading).toHaveCSS("opacity","1");
});
test("homepage respects reduced motion and keeps sections visible",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  await expect(page.locator("#discover .section-heading")).not.toHaveAttribute("data-motion","waiting");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior","auto");
  await expect(page.locator(".hero-copy")).toHaveCSS("animation-name","none");
});
test("desktop mouse wheel eases toward its scroll destination",async({page},testInfo)=>{
  test.skip(testInfo.project.name==="mobile","Touch scrolling remains native.");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto("/");
  await page.mouse.move(20,250);
  await page.mouse.wheel(0,500);
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(300);
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThanOrEqual(495);
  await expect.poll(()=>page.locator(".hero").evaluate(el=>parseFloat(el.style.getPropertyValue("--hero-shift")))).toBeGreaterThan(0);
});

test("opening viewport shows only the hero with a translucent planner",async({page})=>{
  await page.goto("/");
  await expect.poll(()=>page.locator(".heritage-places").evaluate(el=>el.getBoundingClientRect().top-window.innerHeight)).toBeGreaterThanOrEqual(-1);
  await expect(page.locator(".planner")).toHaveCSS("background-color","rgba(255, 255, 255, 0.73)");
  await expect(page.locator(".planner")).toBeVisible();
});
test("desktop navigation has animated hover styling",async({page},testInfo)=>{
  test.skip(testInfo.project.name==="mobile","Hover is a desktop interaction.");
  await page.goto("/");
  const link=page.getByRole("link",{name:"Explore",exact:true});
  await link.hover();
  await expect(link).toHaveCSS("background-color","rgb(230, 242, 245)");
  await expect.poll(()=>link.evaluate(el=>getComputedStyle(el,"::after").opacity)).toBe("1");
});
