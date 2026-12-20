"use client";
import {useLocale,LanguageSwitch} from "../Locale";
import {useEffect,useMemo,useRef,useState} from "react";
import type {FormEvent} from "react";
import Link from "next/link";
import {airports,hotelCities} from "../../lib/booking.mjs";
import type {Booking,FlightSearch,HotelSearch,Offer,Search,PaymentMethod} from "../../lib/booking.mjs";
import {todayISO} from "../../lib/planner.mjs";
import {BookingHeader,BookingFooter} from "./BookingHeader";

type Results={search:Search;offers:Offer[]};
const format=(cents:number)=>new Intl.NumberFormat("en-DE",{style:"currency",currency:"EUR"}).format(cents/100);
const duration=(m:number)=>`${Math.floor(m/60)}h ${m%60}m`;
function localDate(days:number){const d=new Date();d.setDate(d.getDate()+days);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
async function requestJSON(url:string,init?:RequestInit){
  const res=await fetch(url,init);const data=await res.json();
  if(!res.ok)throw new Error(data.error||"Unable to complete request.");
  return data;
}
function OfferDetails({offer,search}:{offer:Offer;search:Search}){
  const {t}=useLocale();
  if(offer.kind==="flight"&&search.kind==="flight")return <div className="offer-details">
    <div className="flight-timing"><div><strong>{offer.departureTime}</strong><span>{search.from} · local departure</span></div><div className="flight-line"><span>{duration(offer.durationMinutes)}</span><div><i/>─────<i/></div><span>{offer.stops===0?"Nonstop":offer.stops+" stop"}</span></div><div><strong>{search.to}</strong><span>{t("Destination")}</span></div></div>
    <p>{search.tripType==="round-trip"?"Round-trip · "+search.returnDate:"One-way"} · {search.cabin==="business"?"Business":"Economy"} · {search.travelers} traveler(s)</p><p>{offer.baggage}</p>
  </div>;
  if(offer.kind==="hotel"&&search.kind==="hotel")return <div className="offer-details"><p className="stars" aria-label={offer.stars+" star demo property"}>{"★".repeat(offer.stars)} <span>{offer.stars}-star property</span></p><strong>{offer.room}</strong><p>{offer.nights} night(s) · {search.rooms} room(s) · {search.guests} guest(s)</p><div className="amenities">{offer.amenities.map(a=><span key={a}>{a}</span>)}</div></div>;
  return null;
}
export default function BookingSearch(){
  const {t}=useLocale();
  const [kind,setKind]=useState<"flight"|"hotel">("flight");
  const [flight,setFlight]=useState<FlightSearch>({kind:"flight",from:"BER",to:"CDG",tripType:"round-trip",departure:"",returnDate:"",travelers:1,cabin:"economy"});
  const [hotel,setHotel]=useState<HotelSearch>({kind:"hotel",city:"paris",checkIn:"",checkOut:"",guests:2,rooms:1});
  const [today,setToday]=useState("");
  const [results,setResults]=useState<Results|null>(null);
  const [selected,setSelected]=useState<Offer|null>(null);
  const [sort,setSort]=useState("price");
  const [filter,setFilter]=useState("all");
  const [compare,setCompare]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [payBusy,setPayBusy]=useState(false);
  const [error,setError]=useState("");
  const [checkoutError,setCheckoutError]=useState("");
  const [payment,setPayment]=useState<PaymentMethod>("demo");
  const [stripe,setStripe]=useState(false);
  const [sessionReady,setSessionReady]=useState(false);
  const [ack,setAck]=useState(false);
  const [receipt,setReceipt]=useState<Booking|null>(null);
  const attempt=useRef<string>("");
  const searchVersion=useRef(0);
  useEffect(()=>{
    const params=new URLSearchParams(location.search);
    if(params.get("type")==="hotel")setKind("hotel");
    const destination=params.get("city");
    setToday(todayISO());setFlight(f=>({...f,departure:localDate(7),returnDate:localDate(12)}));
    setHotel(h=>({...h,city:hotelCities.some(c=>c.id===destination)?destination!:h.city,checkIn:localDate(7),checkOut:localDate(12)}));
    requestJSON("/api/bookings",{cache:"no-store"}).then(data=>{setStripe(data.stripeEnabled===true);setSessionReady(true);}).catch(()=>setSessionReady(false));
  },[]);
  const list=useMemo(()=>{
    if(!results)return [];
    return results.offers.filter(o=>filter==="all"||(o.kind==="flight"?o.stops===0:o.stars>=Number(filter))).sort((a,b)=>sort==="price"?a.amount-b.amount:sort==="duration"&&a.kind==="flight"&&b.kind==="flight"?a.durationMinutes-b.durationMinutes:a.kind==="hotel"&&b.kind==="hotel"?b.stars-a.stars:a.amount-b.amount);
  },[results,sort,filter]);
  function resetResults(){searchVersion.current++;setResults(null);setSelected(null);setReceipt(null);setCompare([]);setError("");setCheckoutError("");setBusy(false);setAck(false);}
  function switchKind(k:"flight"|"hotel"){if(k!==kind){setKind(k);resetResults();setFilter("all");setSort("price");}}
  function changeFlight<K extends keyof FlightSearch>(key:K,value:FlightSearch[K]){setFlight(f=>({...f,[key]:value}));resetResults();}
  function changeHotel<K extends keyof HotelSearch>(key:K,value:HotelSearch[K]){setHotel(h=>({...h,[key]:value}));resetResults();}
  async function search(e:FormEvent){
    e.preventDefault();const version=++searchVersion.current;setBusy(true);setError("");setResults(null);setSelected(null);setReceipt(null);setCompare([]);setFilter("all");setSort("price");
    try{const data=await requestJSON("/api/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(kind==="flight"?flight:hotel)});if(version===searchVersion.current){setResults(data);requestAnimationFrame(()=>document.getElementById("search-results")?.scrollIntoView({behavior:"smooth"}));}}
    catch(e){if(version===searchVersion.current)setError(e instanceof Error?e.message:"Search failed.");}
    finally{if(version===searchVersion.current)setBusy(false);}
  }
  function select(offer:Offer){setSelected(offer);setReceipt(null);setCheckoutError("");setAck(false);setPayment("demo");attempt.current=crypto.randomUUID();requestAnimationFrame(()=>document.getElementById("checkout")?.scrollIntoView({behavior:"smooth"}));}
  function toggleCompare(id:string){setCompare(c=>c.includes(id)?c.filter(x=>x!==id):c.length<3?[...c,id]:c);}
  async function confirm(e:FormEvent){
    e.preventDefault();if(!selected||!results||!ack||payBusy)return;
    setPayBusy(true);setCheckoutError("");
    try{
      if(!sessionReady){const data=await requestJSON("/api/bookings",{cache:"no-store"});setStripe(data.stripeEnabled===true);setSessionReady(true);}
      const data=await requestJSON("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({search:results.search,offerId:selected.id,paymentMethod:payment,requestId:attempt.current})});
      if(data.checkoutUrl){location.assign(data.checkoutUrl);return;}
      setReceipt(data.booking);setSelected(null);setAck(false);requestAnimationFrame(()=>document.getElementById("confirmation")?.scrollIntoView({behavior:"smooth"}));
    }catch(e){setCheckoutError(e instanceof Error?e.message:"Booking failed.");}
    finally{setPayBusy(false);}
  }
  return <><BookingHeader active="search"/><main className="booking-main">
    <section className="booking-hero"><div className="booking-hero-inner"><p className="eyebrow">{t("Travelite booking desk")}</p><h1>{t("Find your next flight or stay.")}</h1><p>{t("Explore sample offers, compare options and try a complete booking checkout.")}</p><Link className="live-hero-link" href="/travel">{t("Search real flights & hotels →")}</Link></div></section>
    <section className="section booking-search-section">
      <div className="booking-search-panel"><div className="booking-tabs" role="group" aria-label="Booking type"><button disabled={payBusy} className={kind==="flight"?"booking-tab active":"booking-tab"} aria-pressed={kind==="flight"} onClick={()=>switchKind("flight")}>{t("✈ Flights")}</button><button disabled={payBusy} className={kind==="hotel"?"booking-tab active":"booking-tab"} aria-pressed={kind==="hotel"} onClick={()=>switchKind("hotel")}>{t("▤ Hotels")}</button><span className="demo-tag">{t("Demo inventory")}</span></div>
        <form onSubmit={search}><fieldset disabled={busy||payBusy} className="booking-fields">
        {kind==="flight"?<>
          <div className="booking-type"><label>{t("Trip type")}<select value={flight.tripType} onChange={e=>changeFlight("tripType",e.target.value as FlightSearch["tripType"])}><option value="round-trip">{t("Round trip")}</option><option value="one-way">{t("One way")}</option></select></label><label>{t("Cabin class")}<select value={flight.cabin} onChange={e=>changeFlight("cabin",e.target.value as FlightSearch["cabin"])}><option value="economy">{t("Economy")}</option><option value="business">{t("Business")}</option></select></label></div>
          <div className="booking-form-grid"><label>{t("Flying from")}<select value={flight.from} onChange={e=>changeFlight("from",e.target.value)}>{airports.map(a=><option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}</select></label><label>{t("Flying to")}<select value={flight.to} onChange={e=>changeFlight("to",e.target.value)}>{airports.map(a=><option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}</select></label><label>{t("Departure")}<input required type="date" min={today} value={flight.departure} onChange={e=>changeFlight("departure",e.target.value)}/></label>{flight.tripType==="round-trip"&&<label>{t("Return")}<input required type="date" min={flight.departure||today} value={flight.returnDate||""} onChange={e=>changeFlight("returnDate",e.target.value)}/></label>}<label>{t("Travelers")}<input required type="number" min={1} max={6} value={flight.travelers||""} onChange={e=>changeFlight("travelers",Number(e.target.value))}/></label></div>
        </>:<div className="booking-form-grid hotel-fields"><label>{t("Destination")}<select value={hotel.city} onChange={e=>changeHotel("city",e.target.value)}>{hotelCities.map(c=><option key={c.id} value={c.id}>{c.name}, {c.country}</option>)}</select></label><label>{t("Check-in")}<input required type="date" min={today} value={hotel.checkIn} onChange={e=>changeHotel("checkIn",e.target.value)}/></label><label>{t("Check-out")}<input required type="date" min={hotel.checkIn||today} value={hotel.checkOut} onChange={e=>changeHotel("checkOut",e.target.value)}/></label><label>{t("Guests")}<input required type="number" min={1} max={12} value={hotel.guests||""} onChange={e=>changeHotel("guests",Number(e.target.value))}/></label><label>{t("Rooms")}<input required type="number" min={1} max={6} value={hotel.rooms||""} onChange={e=>changeHotel("rooms",Number(e.target.value))}/></label></div>}
        </fieldset><div className="booking-search-bottom"><p className="small">{t("Fictional airlines, hotels and illustrative prices. No real availability or reservations.")}</p><button className="primary" type="submit" disabled={busy||payBusy}>{t(busy?"Searching…":kind==="flight"?"Search flights":"Search hotels")}</button></div></form>{error&&<p className="error" role="alert">{t(error)}</p>}
      </div>
    </section>
    {!results&&<section className="section booking-intro"><div className="booking-intro-grid"><div className="panel"><h3>{t("Choose dates and destinations")}</h3><p>{t("Search a curated demo catalogue with flexible filters.")}</p></div><div className="panel"><h3>{t("Find your preferred option")}</h3><p>{t("Compare totals, flight duration, hotel class and amenities.")}</p></div><div className="panel"><h3>{t("Try a secure demo checkout")}</h3><p>{t("Your reservation is recorded in the booking database.")}</p></div></div></section>}
    {results&&<section className="section search-results" id="search-results">
      <div className="section-heading"><div><p className="eyebrow">{t(kind==="flight"?"Flight options":"Hotel options")}</p><h2>{results.search.kind==="flight"?results.search.from+" to "+results.search.to:hotelCities.find(c=>c.id===(results.search as HotelSearch).city)?.name+" stays"}</h2><p>{list.length} of {results.offers.length} demo offers · All totals in EUR</p></div><Link className="text-link" href="/bookings">{t("View my bookings →")}</Link></div>
      <div className="result-layout"><aside className="panel result-filters"><h3>{t("Refine results")}</h3><label>{t("Sort by")}<select value={sort} onChange={e=>setSort(e.target.value)}><option value="price">{t("Lowest total price")}</option>{kind==="flight"?<option value="duration">{t("Shortest duration")}</option>:<option value="stars">{t("Highest hotel class")}</option>}</select></label><label>{t(kind==="flight"?"Stops":"Hotel class")}<select aria-label={t(kind==="flight"?"Stops":"Hotel class")} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t("Any")}</option>{kind==="flight"?<option value="nonstop">{t("Nonstop only")}</option>:<><option value="4">{t("4 stars or higher")}</option><option value="5">{t("5 stars")}</option></>}</select></label><p className="small">{t("Select up to three offers to compare.")}</p></aside><div className="offer-list">
        {list.length===0&&<div className="empty">{t("No matching offers.")} <button className="text-link" onClick={()=>setFilter("all")}>{t("Clear filters")}</button></div>}
        {list.map(o=><article className="offer-card" key={o.id}><div className="offer-body"><div className="offer-name"><span className="offer-mark">{o.kind==="flight"?"✈":"▤"}</span><div><h3>{o.name}</h3><p className="small">{o.subtitle}</p></div></div><OfferDetails offer={o} search={results.search}/></div><div className="offer-price"><span className="small">{t(o.kind==="flight"?"Total fare":"From / total stay")}</span><strong>{format(o.amount)}</strong><span className="small">{format(o.unit)} / {t(o.kind==="flight"?"person / leg":"room / night")}</span><button className="primary" disabled={payBusy} onClick={()=>select(o)}>{t(o.kind==="flight"?"Select flight":"Select hotel")}</button><label className="compare-label"><input type="checkbox" checked={compare.includes(o.id)} disabled={!compare.includes(o.id)&&compare.length>=3} onChange={()=>toggleCompare(o.id)}/> {t("Compare")}</label></div></article>)}
      </div></div>
      {compare.length>0&&<div className="panel comparison"><div className="section-heading"><div><h3>{t("Compare selected offers")}</h3><p className="small">{t("Total costs include the selected travelers or rooms.")}</p></div><button className="text-link" onClick={()=>setCompare([])}>{t("Clear comparison")}</button></div><div className="compare-grid">{results.offers.filter(o=>compare.includes(o.id)).map(o=><div key={o.id}><h3>{o.name}</h3><strong>{format(o.amount)}</strong><p>{o.kind==="flight"?duration(o.durationMinutes)+" · "+o.stops+" stop(s)":o.stars+" stars · "+o.room}</p></div>)}</div></div>}
    </section>}
    {selected&&results&&<section className="section checkout-section" id="checkout"><div className="section-heading"><div><p className="eyebrow">{t("Checkout")}</p><h2>{t("Review your reservation")}</h2><p>{t("No real ticket or hotel reservation will be issued.")}</p></div></div><div className="checkout-grid"><form className="panel checkout-form" onSubmit={confirm}><h3>{t("Payment option")}</h3><label className="radio-option"><input type="radio" name="payment" checked={payment==="demo"} disabled={payBusy} onChange={()=>{setPayment("demo");attempt.current=crypto.randomUUID();}}/><span><strong>{t("Simulated payment")}</strong><small>{t("No card details or external account needed.")}</small></span></label>{stripe&&<label className="radio-option"><input type="radio" name="payment" checked={payment==="stripe"} disabled={payBusy} onChange={()=>{setPayment("stripe");attempt.current=crypto.randomUUID();}}/><span><strong>{t("Stripe test checkout")}</strong><small>{t("Use Stripe's test card only. No real charge.")}</small></span></label>}<label className="radio-option ack-label"><input type="checkbox" required checked={ack} disabled={payBusy} onChange={e=>setAck(e.target.checked)}/><span>{t("I understand this is a fictional booking and not a real reservation.")}</span></label><button className="primary w-full" type="submit" disabled={!ack||payBusy}>{t(payBusy?"Processing…":payment==="stripe"?"Continue to Stripe test checkout":"Confirm demo booking")}</button>{checkoutError&&<p role="alert" className="error">{t(checkoutError)}</p>}</form><aside className="panel order-summary"><h3>{t("Booking summary")}</h3><h4>{selected.name}</h4><p>{selected.subtitle}</p><OfferDetails offer={selected} search={results.search}/><div className="summary-total"><span>{t("Total (EUR)")}</span><strong>{format(selected.amount)}</strong></div></aside></div></section>}
    {receipt&&<section className="section" id="confirmation"><div className="confirmation-panel"><span className="success-icon">✓</span><div><h2>{t("Demo booking confirmed!")}</h2><p>{receipt.offer.name} · {format(receipt.amount)}</p><p>{t("Reference:")} <strong>{receipt.id.slice(0,8).toUpperCase()}</strong></p><p className="small">{t("Saved to the server database. No real travel service was purchased.")}</p></div><Link href="/bookings" className="primary">{t("My bookings")}</Link></div></section>}
  </main><BookingFooter/></>;
}
