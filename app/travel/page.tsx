"use client";
import {useLocale,LanguageSwitch} from "../Locale";
import {useEffect,useMemo,useRef,useState} from "react";
import type {FormEvent} from "react";
import Link from "next/link";
import {liveAirports,liveCities,validateLiveSearch,externalSearchLinks} from "../../lib/live-travel.mjs";
import type {LiveFlightSearch,LiveHotelSearch,LiveResult,ProviderMode,ProviderOffer,ExternalLink} from "../../lib/live-travel.mjs";
import {BookingHeader,BookingFooter} from "../booking/BookingHeader";
import {todayISO} from "../../lib/planner.mjs";
function future(days:number){const d=new Date();d.setDate(d.getDate()+days);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function price(amount:string,currency:string){try{return new Intl.NumberFormat("en-DE",{style:"currency",currency}).format(Number(amount));}catch{return amount+" "+currency;}}
function localTime(value:string){return value.slice(0,10)+" "+value.slice(11,16);}
function duration(value:string|null){if(!value)return "Duration unavailable";const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(value);return m?[(m[1]?m[1]+"d":""),(m[2]?m[2]+"h":""),(m[3]?m[3]+"m":"")].filter(Boolean).join(" "):value;}
function Links({links}:{links:ExternalLink[]}){const {t}=useLocale();return <div className="external-links">{links.map(l=><a key={l.name} className="secondary" href={l.url} target="_blank" rel="noopener noreferrer">{t("Open")} {l.name} ↗</a>)}</div>;}
const descriptions:Record<ProviderMode,string>={
  live:"Live provider search enabled. Availability and prices come from Duffel and may change.",
  sandbox:"Provider sandbox enabled. These are test offers, not real travel inventory.",
  external:"Direct search mode. Open real travel providers with your search criteria; no sample prices are shown.",
  locked:"A live token is configured, but live search is disabled until explicitly enabled. Use external search meanwhile."
};
export default function RealTravel(){
  const {t}=useLocale();
  const [kind,setKind]=useState<"flight"|"hotel">("flight");
  const [flight,setFlight]=useState<LiveFlightSearch>({kind:"flight",from:"BER",to:"CDG",tripType:"round-trip",departure:"",returnDate:"",travelers:1,cabin:"economy"});
  const [hotel,setHotel]=useState<LiveHotelSearch>({kind:"hotel",city:"paris",checkIn:"",checkOut:"",guests:2,rooms:1});
  const [today,setToday]=useState("");
  const [mode,setMode]=useState<ProviderMode>("external");
  const [result,setResult]=useState<LiveResult|null>(null);
  const [fallback,setFallback]=useState<ExternalLink[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [sort,setSort]=useState("price");
  const [filter,setFilter]=useState("all");
  const [selected,setSelected]=useState<string[]>([]);
  const version=useRef(0);
  useEffect(()=>{
    const params=new URLSearchParams(location.search);
    if(params.get("type")==="hotel")setKind("hotel");
    setToday(todayISO());setFlight(f=>({...f,departure:future(7),returnDate:future(12)}));setHotel(h=>({...h,checkIn:future(7),checkOut:future(12)}));
    fetch("/api/travel-search",{cache:"no-store"}).then(r=>r.json()).then(data=>{if(data.mode in descriptions)setMode(data.mode);}).catch(()=>{});
  },[]);
  function reset(){version.current++;setResult(null);setFallback([]);setError("");setBusy(false);setSelected([]);}
  function switchKind(k:"flight"|"hotel"){setKind(k);reset();setFilter("all");setSort("price");}
  function f<K extends keyof LiveFlightSearch>(key:K,value:LiveFlightSearch[K]){setFlight(old=>({...old,[key]:value}));reset();}
  function h<K extends keyof LiveHotelSearch>(key:K,value:LiveHotelSearch[K]){setHotel(old=>({...old,[key]:value}));reset();}
  async function search(e:FormEvent){
    e.preventDefault();const id=++version.current;setError("");setResult(null);setSelected([]);setBusy(true);setFilter("all");
    try{
      const normalized=validateLiveSearch(kind==="flight"?flight:hotel);
      setFallback(externalSearchLinks(normalized));
      const response=await fetch("/api/travel-search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(normalized)});
      const data=await response.json();
      if(!response.ok)throw Error(data.error||"Unable to search the provider.");
      if(version.current===id){setResult(data);setMode(data.mode);requestAnimationFrame(()=>document.getElementById("live-results")?.scrollIntoView({behavior:"smooth"}));}
    }catch(e){if(version.current===id){setError(e instanceof Error?e.message:"Unable to search.");requestAnimationFrame(()=>document.getElementById("live-results")?.scrollIntoView({behavior:"smooth"}));}}
    finally{if(version.current===id)setBusy(false);}
  }
  const visible=useMemo(()=>{
    const offers=result?.offers||[];
    return offers.filter(o=>filter==="all"||(o.kind==="flight"?o.slices.every(s=>s.stops===0):(o.stars||0)>=Number(filter))).sort((a,b)=>{
      if(sort==="rating"&&a.kind==="hotel"&&b.kind==="hotel")return (b.reviewScore||0)-(a.reviewScore||0);
      // Group currencies before comparing amounts; never treat USD/GBP/EUR as interchangeable.
      return a.currency.localeCompare(b.currency)||Number(a.amount)-Number(b.amount);
    });
  },[result,sort,filter]);
  function toggle(id:string){setSelected(s=>s.includes(id)?s.filter(x=>x!==id):s.length<3?[...s,id]:s);}
  const statusLabel=mode==="live"?"Live results":mode==="sandbox"?"Provider sandbox":"External search";
  return <><BookingHeader active="live"/><main className="booking-main">
    <section className="booking-hero"><div className="booking-hero-inner"><h1>{t("Find real flights and hotels.")}</h1><p>{t("Search travel providers, compare available options and continue to a real booking website.")}</p><Link className="live-hero-link" href="/booking">{t("Try the separate demo checkout →")}</Link></div></section>
    <section className="section booking-search-section"><div className="booking-search-panel">
      <div className="booking-tabs" role="group" aria-label="Travel search type"><button className={kind==="flight"?"booking-tab active":"booking-tab"} aria-pressed={kind==="flight"} onClick={()=>switchKind("flight")}>{t("✈ Flights")}</button><button className={kind==="hotel"?"booking-tab active":"booking-tab"} aria-pressed={kind==="hotel"} onClick={()=>switchKind("hotel")}>{t("▤ Hotels")}</button><span className="demo-tag">{statusLabel}</span></div>
      <div className="live-mode-message" role="status">{t(descriptions[mode])}</div>
      <form onSubmit={search}><fieldset className="booking-fields" disabled={busy}>
      {kind==="flight"?<>
        <div className="booking-type"><label>{t("Trip type")}<select value={flight.tripType} onChange={e=>f("tripType",e.target.value as LiveFlightSearch["tripType"])}><option value="round-trip">{t("Round trip")}</option><option value="one-way">{t("One way")}</option></select></label><label>{t("Cabin class")}<select value={flight.cabin} onChange={e=>f("cabin",e.target.value as LiveFlightSearch["cabin"])}><option value="economy">{t("Economy")}</option><option value="premium_economy">{t("Premium economy")}</option><option value="business">{t("Business")}</option><option value="first">{t("First")}</option></select></label></div>
        <div className="booking-form-grid"><label>{t("Origin (IATA code)")}<input list="travel-airports" required maxLength={3} pattern="[A-Za-z]{3}" value={flight.from} onChange={e=>f("from",e.target.value.toUpperCase())}/></label><label>{t("Destination (IATA code)")}<input list="travel-airports" required maxLength={3} pattern="[A-Za-z]{3}" value={flight.to} onChange={e=>f("to",e.target.value.toUpperCase())}/></label><datalist id="travel-airports">{liveAirports.map(a=><option key={a.code} value={a.code}>{a.city}</option>)}</datalist><label>{t("Departure")}<input required type="date" min={today} value={flight.departure} onChange={e=>f("departure",e.target.value)}/></label>{flight.tripType==="round-trip"&&<label>{t("Return")}<input required type="date" min={flight.departure||today} value={flight.returnDate||""} onChange={e=>f("returnDate",e.target.value)}/></label>}<label>{t("Adults")}<input required type="number" min={1} max={6} value={flight.travelers||""} onChange={e=>f("travelers",Number(e.target.value))}/></label></div><p className="small mt-2">Use any three-letter airport/city code, e.g. BER (Berlin), CDG (Paris), MAA (Chennai).</p>
      </>:<div className="booking-form-grid hotel-fields"><label>{t("Destination")}<select value={hotel.city} onChange={e=>h("city",e.target.value)}>{liveCities.map(c=><option key={c.id} value={c.id}>{c.name}, {c.country}</option>)}</select></label><label>{t("Check-in")}<input required type="date" min={today} value={hotel.checkIn} onChange={e=>h("checkIn",e.target.value)}/></label><label>{t("Check-out")}<input required type="date" min={hotel.checkIn||today} value={hotel.checkOut} onChange={e=>h("checkOut",e.target.value)}/></label><label>{t("Adults")}<input required type="number" min={1} max={12} value={hotel.guests||""} onChange={e=>h("guests",Number(e.target.value))}/></label><label>{t("Rooms")}<input required type="number" min={1} max={6} value={hotel.rooms||""} onChange={e=>h("rooms",Number(e.target.value))}/></label></div>}
      </fieldset><div className="booking-search-bottom"><p className="small">{t("No payment or real reservation is made by Travelite. Confirm final availability and price with the booking provider.")}</p><button className="primary" type="submit" disabled={busy}>{t(busy?"Searching provider…":kind==="flight"?"Search real flights":"Search real hotels")}</button></div></form>
    </div></section>
    {(result||error)&&<section className="section search-results" id="live-results">
      {error&&<p className="error" role="alert">{t(error)}</p>}
      {result&&(result.mode==="live"||result.mode==="sandbox")?<><div className="section-heading"><div><p className="eyebrow">{t(result.mode==="live"?"Duffel · Live travel search":"Duffel · Sandbox search")}</p><h2>{visible.length} {kind==="flight"?"flight":"hotel"} results</h2><p>{result.truncated?"Showing up to 50 offers. ":""}Prices are provider estimates in their original currency; no currency conversion applied.</p></div></div>
      <div className="result-layout"><aside className="panel result-filters"><h3>{t("Refine results")}</h3><label>{t("Sort")}<select value={sort} onChange={e=>setSort(e.target.value)}><option value="price">{t("Price within currency")}</option>{kind==="hotel"&&<option value="rating">{t("Guest rating")}</option>}</select></label><label>{t(kind==="flight"?"Flight stops":"Hotel class")}<select aria-label={t(kind==="flight"?"Flight stops":"Hotel class")} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t("Any")}</option>{kind==="flight"?<option value="nonstop">{t("Nonstop only")}</option>:<><option value="4">{t("4+ stars")}</option><option value="5">{t("5 stars")}</option></>}</select></label></aside><div className="offer-list">
        {visible.length===0&&<div className="empty">{t("No matching provider offers. Try other dates, clear the filter or use an external search.")}</div>}
        {visible.map(o=><article className="offer-card" key={o.id}><div className="offer-body">
          <div className="offer-name">{o.kind==="hotel"&&o.image?<img className="live-hotel-photo" src={o.image} alt={o.name} loading="lazy" referrerPolicy="no-referrer"/>:<span className="offer-mark">{o.kind==="flight"?"✈":"▤"}</span>}<div><h3>{o.name}</h3>{o.kind==="hotel"&&<p className="small">{o.address||t("Address unavailable")}</p>}</div></div>
          {o.kind==="flight"?o.slices.map((s,i)=><div className="live-slice" key={i}><p className="small">{t(i===0?"Outbound":"Return")}</p><div className="live-flight-row"><div><strong>{s.origin}</strong><p>{localTime(s.departure)}</p></div><div><span>{duration(s.duration)}</span><div className="flight-line">─────</div><span>{s.stops===0?"Nonstop":s.stops+" stop(s)"}</span></div><div><strong>{s.destination}</strong><p>{localTime(s.arrival)}</p></div></div><details><summary>{t("Flight segments")}</summary>{s.segments.map((seg,j)=><p key={j} className="small">{seg.airline} {seg.flightNumber||""} · {seg.origin} → {seg.destination} · {localTime(seg.departure)} – {localTime(seg.arrival)}</p>)}</details></div>):<div className="offer-details">{o.stars&&<p className="stars">{"★".repeat(Math.floor(o.stars))} <span>{o.stars} stars</span></p>}{o.reviewScore!==null&&<p><strong>{o.reviewScore}/10</strong> {t("guest rating")} {o.reviewCount!==null?"("+o.reviewCount+" reviews)":""}</p>}<p>{t("Cheapest available rate for your selected dates and room count. Final room details and price must be checked at booking.")}</p>{o.dueAtProperty&&o.dueCurrency&&Number(o.dueAtProperty)>0&&<p>{t("Reported due at property:")} {price(o.dueAtProperty,o.dueCurrency)}</p>}</div>}
        </div><div className="offer-price"><span className="small">{t(o.kind==="flight"?"Total fare":"From / total stay")}</span><strong>{price(o.amount,o.currency)}</strong><span className="small">{o.currency} · {t(result.mode==="sandbox"?"Test offer":"Provider quote")}</span>{o.expiresAt&&<span className="small">{t("Expiry:")} {new Date(o.expiresAt).toLocaleString("en-GB",{timeZone:"UTC"})} UTC</span>}<label className="compare-label"><input type="checkbox" checked={selected.includes(o.id)} disabled={!selected.includes(o.id)&&selected.length===3} onChange={()=>toggle(o.id)}/> {t("Compare")}</label></div></article>)}
      </div></div>{selected.length>0&&<div className="panel comparison"><h3>{t("Compare selected offers")}</h3><div className="compare-grid">{result.offers.filter(o=>selected.includes(o.id)).map(o=><div key={o.id}><h3>{o.name}</h3><strong>{price(o.amount,o.currency)}</strong><p>{o.kind==="flight"?o.slices.map(s=>duration(s.duration)).join(" / "):o.reviewScore!==null?o.reviewScore+"/10 guest rating":"Rating unavailable"}</p></div>)}</div></div>}</>:result&&<div className="panel external-results"><p className="eyebrow">{t("Real travel · External search")}</p><h2>{t("Your search is ready")}</h2><p>{result.search.kind==="flight"?`${result.search.from} → ${result.search.to} · ${result.search.departure}${result.search.returnDate?" – "+result.search.returnDate:""} · ${result.search.travelers} adult(s)`:`${liveCities.find(c=>c.id===(result.search as LiveHotelSearch).city)?.name} · ${result.search.checkIn} – ${result.search.checkOut} · ${result.search.rooms} room(s)`}</p><p>{t("Travelite has not retrieved provider inventory. Open the selected travel site to check actual offers and complete the booking there.")}</p></div>}
      {(result?.links||fallback).length>0&&<div className="panel external-results"><h3>{t("Continue to a travel provider")}</h3><p>{t("These links open a new search using your criteria, not a reservation of a particular offer. Confirm the search dates and final price on the external site.")}</p><Links links={result?.links||fallback}/></div>}
    </section>}
    {!result&&!error&&<section className="section booking-intro"><div className="booking-intro-grid"><div className="panel"><h3>{t("Search actual travel")}</h3><p>{t("Use a configured travel API or open external provider searches without a key.")}</p></div><div className="panel"><h3>{t("Compare provider results")}</h3><p>{t("Review prices in their original currency, flight segments or accommodation ratings.")}</p></div><div className="panel"><h3>{t("Book on the provider")}</h3><p>{t("Complete real reservations through the provider. Use the separate demo to test our checkout.")}</p></div></div></section>}
  </main><BookingFooter/></>;
}
