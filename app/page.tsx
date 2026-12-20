"use client";
import {useLocale,LanguageSwitch} from "./Locale";
import {useEffect,useMemo,useRef,useState} from "react";
import type {FormEvent} from "react";
import Link from "next/link";
import PlacesMap from "./PlacesMap";
import HomeMotion from "./HomeMotion";
import {catalog,makeItinerary,todayISO} from "../lib/planner.mjs";
import type {Trip, Quote, Destination} from "../lib/planner.mjs";

type City = {id:number;name:string;country?:string;admin1?:string;latitude:number;longitude:number;feature_code?:string};
type Saved = {id:string;quote:Quote;created:string;status:"planned"|"demo-booked"};
const currency = new Intl.NumberFormat("en-DE",{style:"currency",currency:"EUR",maximumFractionDigits:0});
const asset = (image:string) => "/travelite/"+image;
const regions=["All","Europe","Asia","Oceania","Africa","North America","South America"];
const guides=[["Asia","asia.png","Asia"],["Australia","Aus.png","Australia"],["Europe","Euro.png","Europe"],["New Zealand","newz.png","New_Zealand"],["Islands","Isla.png","Islands"]];
const key="travelite:v1";
function scrollToSection(id:string){
  document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"start"});
}
function loadSaved():{saved:Saved[];favorites:string[]} {
  try {
    const value=JSON.parse(localStorage.getItem(key)||"{}");
    return {saved:Array.isArray(value.saved)?value.saved.filter((x:Saved)=>x?.id&&x.quote?.destination?.name&&Number.isFinite(x.quote.total)):[], favorites:Array.isArray(value.favorites)?value.favorites.filter((x:unknown)=>typeof x==="string"):[]};
  } catch{return {saved:[],favorites:[]};}
}
export default function Home() {
  const {t}=useLocale();
  const [trip,setTrip]=useState<Trip>({origin:"Berlin",destinationId:"paris",departure:"",days:5,travelers:1});
  const [quote,setQuote]=useState<Quote|null>(null);
  const [saved,setSaved]=useState<Saved[]>([]);
  const [favorites,setFavorites]=useState<string[]>([]);
  const [ready,setReady]=useState(false);
  const [region,setRegion]=useState("All");
  const [query,setQuery]=useState("");
  const [onlySaved,setOnlySaved]=useState(false);
  const [cities,setCities]=useState<City[]>([]);
  const [customCity,setCustomCity]=useState<City|null>(null);
  const [cityStatus,setCityStatus]=useState("");
  useEffect(()=>{
    setCities([]);setCityStatus("");
    const name=query.trim();
    if(name.length<3||onlySaved||region!=="All"||catalog.some(d=>d.name.toLowerCase()===name.toLowerCase()))return;
    const controller=new AbortController();
    setCityStatus("Searching worldwide…");
    const timer=setTimeout(async()=>{
      try{
        const url=new URL("https://geocoding-api.open-meteo.com/v1/search");
        url.search=new URLSearchParams({name,count:"20",language:"en",format:"json"}).toString();
        const response=await fetch(url,{signal:controller.signal});
        if(!response.ok)throw new Error("Search unavailable");
        const data=await response.json();
        if(!controller.signal.aborted){setCities((Array.isArray(data.results)?data.results:[]).filter((c:City)=>Number.isSafeInteger(c.id)&&typeof c.name==="string"&&c.feature_code?.startsWith("PPL")&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)&&!catalog.some(d=>d.name.toLowerCase()===c.name.toLowerCase()&&d.country===c.country)).map((c:City)=>({...c,country:c.country||""})));setCityStatus("");}
      }catch{if(!controller.signal.aborted)setCityStatus("Worldwide search unavailable. Please try again.");}
    },450);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[query,region,onlySaved]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [minDate,setMinDate]=useState("");
  const requestId=useRef(0);
  const visible=useMemo(()=>catalog.filter(d=>(region==="All"||d.region===region)&&(!onlySaved||favorites.includes(d.id))&&[d.name,d.country,d.region].join(" ").toLowerCase().includes(query.trim().toLowerCase())),[region,query,onlySaved,favorites]);
  useEffect(()=>{const data=loadSaved();setSaved(data.saved);setFavorites(data.favorites);setMinDate(todayISO());setReady(true);},[]);
  useEffect(()=>{if(ready)try{localStorage.setItem(key,JSON.stringify({saved,favorites}));}catch{setNotice("Browser storage is unavailable; changes last only until you close this page.");}},[ready,saved,favorites]);
  function change<K extends keyof Trip>(field:K,value:Trip[K]) {requestId.current++;setBusy(false);setTrip(t=>({...t,[field]:value}));setQuote(null);setError("");setNotice("");}
  function selectDestination(d:Destination){change("destinationId",d.id);scrollToSection("plan");}
  function toggleFavorite(id:string){setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();const id=++requestId.current;setError("");setNotice("");setQuote(null);setBusy(true);
    try {
      const res=await fetch("/api/quote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...trip,customCity:trip.destinationId.startsWith("geo-")?customCity:undefined})});
      const result=await res.json();
      if(!res.ok)throw new Error(result.error||"Could not calculate estimate.");
      if(id===requestId.current){setQuote(result);requestAnimationFrame(()=>scrollToSection("estimate"));}
    } catch(e){if(id===requestId.current)setError(e instanceof Error?e.message:"Unable to connect.");} finally{if(id===requestId.current)setBusy(false);}
  }
  function save(status:Saved["status"]){
    if(!quote)return;
    const match=saved.find(item=>JSON.stringify(item.quote.trip)===JSON.stringify(quote.trip));
    if(match){setSaved(old=>old.map(item=>item.id===match.id?{...item,status:status==="demo-booked"?status:item.status}:item));}
    else setSaved(old=>[{id:crypto.randomUUID(),quote,created:new Date().toISOString(),status},...old]);
    setNotice(status==="demo-booked"?"Demo booking saved. No reservation or payment was made.":"Itinerary saved to My trips.");
  }
  return <>
    <header className="site-header home-header"><div className="nav-wrap">
      <a href="#" className="brand"><img src={asset("logo.png")} alt="" width="45" height="45"/><span>Travelite</span></a>
      <nav aria-label="Main navigation"><a href="#discover">{t("Explore")}</a><a href="#plan">{t("Itinerary")}</a><Link href="/booking">{t("Demo booking")}</Link><Link href="/bookings">{t("Bookings")}</Link><a href="#trips">{t("My trips")} <span className="count">{saved.length}</span></a><Link className="home-travel-link" href="/travel">{t("Flights & hotels")}</Link><Link className="account-link" href="/account">{t("Account")}</Link><LanguageSwitch/></nav>
    </div></header>
    <main className="travel-home">
      <HomeMotion/>
      <section className="hero" id="plan"><div className="hero-inner">
        <div className="hero-copy"><h1>{t("A journey")}<br/>{t("to remember.")}</h1><p>{t("Explore destinations, find flights and hotels, and plan your trip.")}</p><div className="hero-book-links"><Link href="/travel">{t("Search flights →")}</Link><Link href="/travel?type=hotel">{t("Find hotels →")}</Link></div></div>
        <form className="planner" onSubmit={submit}>
          <div className="flex items-center justify-between gap-2"><h2>{t("Plan your journey")}</h2><span className="demo-tag">{t("Demo")}</span></div>
          <label>{t("From")}<input required maxLength={80} minLength={2} placeholder={t("Departure city")} value={trip.origin} onChange={e=>change("origin",e.target.value)}/></label>
          <label>{t("To")}<select aria-label={t("To")} value={trip.destinationId} onChange={e=>change("destinationId",e.target.value)}>{customCity&&<option value={"geo-"+customCity.id}>{customCity.name}, {customCity.country}</option>}{catalog.map(d=><option key={d.id} value={d.id}>{d.name}, {t(d.country)}</option>)}</select></label>
          <label>{t("Departure")}<input required type="date" min={minDate} value={trip.departure} onChange={e=>change("departure",e.target.value)}/></label>
          <div className="grid grid-cols-2 gap-3"><label>{t("Travelers")}<input required type="number" min={1} max={9} value={trip.travelers||""} onChange={e=>change("travelers",Number(e.target.value))}/></label><label>{t("Days")}<input required type="number" min={1} max={30} value={trip.days||""} onChange={e=>change("days",Number(e.target.value))}/></label></div>
          <button className="primary w-full" disabled={busy} type="submit">{t(busy?"Calculating…":"Check itinerary & budget")}</button>
          <p className="small">{t("Illustrative prices only. No live flight search or real reservations.")}</p>
          {error&&<p role="alert" className="error">{t(error)}</p>}
        </form>
      </div></section>
      {quote&&<section id="estimate" className="section estimate"><div className="section-heading"><div><p className="eyebrow">{t("Your itinerary")}</p><h2>{quote.destination.name}, {quote.destination.country}</h2><p>{quote.trip.origin} → {quote.destination.name} · {quote.trip.departure} · {quote.trip.days} days · {quote.trip.travelers} traveler(s)</p></div><div className="total"><p>{t("Estimated total")}</p><strong>{currency.format(quote.total)}</strong></div></div>
        <div className="estimate-grid"><div className="panel"><h3>{t("Suggested itinerary")}</h3><ol className="timeline">{makeItinerary(quote.destination,quote.trip.days).map(day=><li key={day.day}><span>{t("Day")} {day.day}</span>{t(day.activity)}</li>)}</ol></div><div className="panel"><h3>{t("Budget breakdown")}</h3><dl className="budget"><div><dt>{t("Transport allowance")}</dt><dd>{currency.format(quote.transport)}</dd></div><div><dt>{t("Stay & daily costs")}</dt><dd>{currency.format(quote.stay)}</dd></div><div><dt>{t("Total estimate")}</dt><dd>{currency.format(quote.total)}</dd></div></dl><p className="small">{t("Fixed sample rates per person, not a quoted airfare or hotel price. No payment details collected.")}</p><button className="primary w-full mt-4" onClick={()=>save("planned")}>{t("Save itinerary")}</button><button className="secondary w-full mt-2" onClick={()=>save("demo-booked")}>{t("Simulate booking")}</button><div className="quote-book-links"><Link href="/travel">{t("Search flight options →")}</Link><Link href="/travel?type=hotel">{t("Search hotel options →")}</Link></div><p aria-live="polite" className="notice">{t(notice)}</p></div></div>
      </section>}
      <PlacesMap onPlan={selectDestination} onExplore={name=>{setRegion("All");setOnlySaved(false);setQuery(name);scrollToSection("discover");}}/>
      <section className="section" id="discover">
        <div className="section-heading"><div><h2>{t("Discover destinations")}</h2></div><label className="search-label">{t("Search destinations")}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("City, country or region")}/></label></div>
        <div className="filters" aria-label="Filter by region">{regions.map(r=><button key={r} className={region===r?"chip active":"chip"} aria-pressed={region===r} onClick={()=>setRegion(r)}>{t(r)}</button>)}<button className={onlySaved?"chip active":"chip"} aria-pressed={onlySaved} onClick={()=>setOnlySaved(v=>!v)}>{t("♥ Saved")}</button></div>
        {visible.length===0&&cities.length===0&&!cityStatus?<p className="empty">{t("No destinations match.")} <button className="text-link" onClick={()=>{setQuery("");setRegion("All");setOnlySaved(false);}}>{t("Reset filters")}</button></p>:<div className="dest-grid">{visible.map(d=><article className="destination-card" key={d.id}><div className="card-photo"><img src={asset(d.image)} alt={d.name} loading="lazy"/><button className="favorite" aria-pressed={favorites.includes(d.id)} aria-label={(favorites.includes(d.id)?"Remove ":"Save ")+d.name+" from favorites"} onClick={()=>toggleFavorite(d.id)}>{favorites.includes(d.id)?"♥":"♡"}</button></div><div className="card-text"><span className="small">{t(d.country)} · {t(d.region)}</span><h3>{d.name}</h3><p>{t(d.description)}</p><div className="card-bottom"><span>{t("From")} <strong>{currency.format(d.daily)}</strong> {t("/ day*")}</span><button className="text-link" onClick={()=>selectDestination(d)}>{t("Plan trip →")}</button></div></div></article>)}</div>}
        {cityStatus&&<p role="status">{t(cityStatus)}</p>}
        {cities.length>0&&<div className="dest-grid">{cities.map(c=><article className="destination-card" key={c.id}><div className="card-text"><span className="small">{c.country} {c.admin1?" · "+c.admin1:""}</span><h3>{c.name}</h3><p>{t("Explore this destination and check travel options.")}</p><button className="text-link" onClick={()=>{setCustomCity(c);change("destinationId","geo-"+c.id);scrollToSection("plan");}}>{t("Plan trip →")}</button><div className="card-bottom"><a className="text-link" href={"https://www.openstreetmap.org/?mlat="+c.latitude+"&mlon="+c.longitude+"#map=12/"+c.latitude+"/"+c.longitude} target="_blank" rel="noreferrer">{t("Map →")}</a><a className="text-link" href={"https://www.booking.com/searchresults.html?ss="+encodeURIComponent(c.name+", "+(c.country||""))} target="_blank" rel="noreferrer">{t("Hotels →")}</a></div><a href={"https://en.wikivoyage.org/wiki/Special:Search?search="+encodeURIComponent(c.name)} target="_blank" rel="noreferrer">{t("Travel guide →")}</a><p className="small"><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">{t("Location data by Open-Meteo / GeoNames")}</a> · <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">CC BY-NC 4.0</a></p></div></article>)}</div>}
        <p className="small">{t("Worldwide city search is available under All. Worldwide itineraries use generic activities and illustrative budget allowances.")}</p>
        <p className="small mt-4">{t("*Illustrative daily allowance per person, excluding transport.")}</p>
      </section>
      <section className="guide-section"><div className="section"><div className="section-heading"><div><h2>{t("Travel guides")}</h2></div></div><div className="guide-grid">{guides.map(([name,img,path])=><a key={name} href={"https://en.wikivoyage.org/wiki/"+path} target="_blank" rel="noreferrer" aria-label={name+" travel guide (opens in a new tab)"}><figure><img src={asset(img)} alt="" loading="lazy"/><figcaption>{t(name)} <span aria-hidden="true">↗</span></figcaption></figure></a>)}</div></div></section>
      <section id="trips" className="section"><div className="section-heading"><div><h2>{t("My trips")}</h2><p>{t("Saved on this browser. You can revisit or remove them anytime.")}</p></div></div>
        {saved.length===0?<div className="empty">{t("No trips yet.")} <a className="text-link" href="#plan">{t("Plan your first trip.")}</a></div>:<div className="trip-list">{saved.map(s=><article key={s.id} className="trip-row"><img src={asset(s.quote.destination.image)} alt="" loading="lazy"/><div><h3>{s.quote.destination.name}</h3><p>{s.quote.trip.departure} · {s.quote.trip.days} days · {s.quote.trip.travelers} traveler(s)</p><p className="small">{t(s.status==="demo-booked"?"Demo booked (simulation)":"Saved itinerary")}</p></div><strong>{currency.format(s.quote.total)}</strong><div className="trip-actions"><button className="text-link" onClick={()=>{requestId.current++;setBusy(false);setTrip(s.quote.trip);if(s.quote.trip.destinationId.startsWith("geo-"))setCustomCity({id:Number(s.quote.trip.destinationId.slice(4)),name:s.quote.destination.name,country:s.quote.destination.country,latitude:0,longitude:0});setQuote(s.quote);setError("");setNotice("");requestAnimationFrame(()=>scrollToSection("estimate"));}}>{t("View")}</button><button className="remove" onClick={()=>setSaved(old=>old.filter(x=>x.id!==s.id))}>{t("Remove")}</button></div></article>)}</div>}
      </section>
    </main>
    <footer><div className="footer-inner"><a href="#" className="brand"><img src={asset("logo.png")} alt="" width="38" height="38"/>Travelite</a><p>{t("Travel planning portfolio project · Demo data, no live bookings")}</p><Link href="/docs">{t("API docs")}</Link><a href="https://github.com/Faaz23/TravelWebsite">{t("Source code")}</a></div></footer>
  </>;
}
