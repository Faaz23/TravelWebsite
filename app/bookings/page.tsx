"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import type {Booking} from "../../lib/booking.mjs";
import {BookingHeader,BookingFooter} from "../booking/BookingHeader";
const money=(cents:number)=>new Intl.NumberFormat("en-DE",{style:"currency",currency:"EUR"}).format(cents/100);
function description(b:Booking){
  const s=b.search;
  return s.kind==="flight"?`${s.from} → ${s.to} · ${s.departure}${s.returnDate?" to "+s.returnDate:""} · ${s.travelers} traveler(s)`:`${s.checkIn} – ${s.checkOut} · ${s.guests} guest(s) · ${s.rooms} room(s)`;
}
async function api(method="GET",input?:unknown){
  const res=await fetch("/api/bookings",{method,cache:"no-store",...(input?{headers:{"Content-Type":"application/json"},body:JSON.stringify(input)}:{})});
  const data=await res.json();if(!res.ok)throw new Error(data.error||"Could not load bookings.");return data;
}
export default function History(){
  const [bookings,setBookings]=useState<Booking[]>([]);
  const [loading,setLoading]=useState(true);
  const [status,setStatus]=useState("all");
  const [kind,setKind]=useState("all");
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState("");
  const [cancelId,setCancelId]=useState("");
  const [receipt,setReceipt]=useState<Booking|null>(null);
  async function load(){const data=await api();setBookings(data.bookings);}
  useEffect(()=>{
    let active=true;
    async function init(){
      try{
        const q=new URLSearchParams(location.search),checkout=q.get("checkout"),id=q.get("booking");
        if(checkout==="success"&&id){
          const result=await api("PATCH",{id,action:"verify"});
          if(active)setNotice(result.booking.status==="confirmed"?"Stripe test payment verified. Your demo reservation is confirmed.":"Test payment is pending. Use Verify payment to check again.");
        }else if(checkout==="cancelled"&&active)setNotice("Test checkout was not completed. You can resume the pending booking.");
        if(checkout)history.replaceState(null,"","/bookings");
        if(active)await load();
      }catch(e){if(active){setError(e instanceof Error?e.message:"Unable to load bookings.");try{await load();}catch{}}}
      finally{if(active)setLoading(false);}
    }
    void init();return()=>{active=false;};
  },[]);
  async function act(id:string,action:string){
    setBusy(id);setError("");setNotice("");
    try{
      const result=await api("PATCH",{id,action});
      if(result.checkoutUrl){location.assign(result.checkoutUrl);return;}
      setBookings(old=>old.map(b=>b.id===id?result.booking:b));setCancelId("");
      if(receipt?.id===id)setReceipt(result.booking);
      setNotice(action==="cancel"?"Demo reservation cancelled.":result.booking.status==="confirmed"?"Test payment verified.":"Payment has not been completed.");
    }catch(e){setError(e instanceof Error?e.message:"Unable to update booking.");}
    finally{setBusy("");}
  }
  const confirmed=bookings.filter(b=>b.status==="confirmed");
  const visible=bookings.filter(b=>(status==="all"||b.status===status)&&(kind==="all"||b.search.kind===kind));
  return <><BookingHeader active="history"/><main className="booking-main"><section className="booking-hero history-hero"><div className="booking-hero-inner"><p className="eyebrow">Your travel dashboard</p><h1>My bookings</h1><p>Review your flight and hotel reservations, test payment status and confirmation references.</p></div></section><section className="section history-section">
    {notice&&<p className="booking-notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}
    <div className="stats-grid"><div className="panel stat"><span>All reservations</span><strong>{bookings.length}</strong></div><div className="panel stat"><span>Confirmed</span><strong>{confirmed.length}</strong></div><div className="panel stat"><span>Confirmed demo value</span><strong>{money(confirmed.reduce((n,b)=>n+b.amount,0))}</strong></div></div>
    <div className="section-heading history-heading"><div><h2>Reservation history</h2><p>Stored in the server database for this browser's private guest session.</p></div><Link href="/booking" className="primary">Search flights &amp; hotels</Link></div>
    <div className="history-filters"><label>Type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All bookings</option><option value="flight">Flights</option><option value="hotel">Hotels</option></select></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Any status</option><option value="confirmed">Confirmed</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option></select></label></div>
    {loading?<div className="empty">Loading reservations…</div>:visible.length===0?<div className="empty"><h3>{bookings.length?"No matching bookings":"No reservations yet"}</h3><p>Search for a flight or hotel and complete a demo checkout.</p><Link className="text-link" href="/booking">Explore offers →</Link></div>:<div className="history-list">{visible.map(b=><article className="history-card" key={b.id}><span className="offer-mark">{b.search.kind==="flight"?"✈":"▤"}</span><div className="history-info"><p className="small">{b.search.kind==="flight"?"Flight":"Hotel"} · Ref {b.id.slice(0,8).toUpperCase()}</p><h3>{b.offer.name}</h3><p>{b.offer.subtitle}</p><p>{description(b)}</p><p className="small">{b.paymentMethod==="stripe"?"Stripe test mode":"Simulated payment"}</p></div><div className="history-value"><strong>{money(b.amount)}</strong><span className={"status-tag "+b.status}>{b.status}</span></div><div className="history-actions"><button className="text-link" onClick={()=>{setReceipt(b);requestAnimationFrame(()=>document.getElementById("receipt")?.scrollIntoView({behavior:"smooth"}));}}>Details</button>{b.paymentMethod==="demo"&&b.status==="confirmed"&&<button className="remove" disabled={busy===b.id} onClick={()=>setCancelId(b.id)}>Cancel booking</button>}{b.paymentMethod==="stripe"&&b.status==="pending"&&<><button className="secondary" disabled={busy===b.id} onClick={()=>act(b.id,"resume")}>Resume checkout</button><button className="text-link" disabled={busy===b.id} onClick={()=>act(b.id,"verify")}>Verify payment</button></>}</div>{cancelId===b.id&&<div className="cancel-confirm"><p>Cancel this fictional reservation? This cannot be undone.</p><button className="secondary" onClick={()=>setCancelId("")}>Keep booking</button><button className="danger-btn" disabled={busy===b.id} onClick={()=>act(b.id,"cancel")}>Confirm cancellation</button></div>}</article>)}</div>}
    {receipt&&<div id="receipt" className="panel booking-receipt"><div className="section-heading"><div><p className="eyebrow">Demo reservation details</p><h2>{receipt.offer.name}</h2></div><button className="text-link" onClick={()=>setReceipt(null)}>Close</button></div><dl className="budget"><div><dt>Reference</dt><dd>{receipt.id.slice(0,8).toUpperCase()}</dd></div><div><dt>Booking status</dt><dd>{receipt.status}</dd></div><div><dt>Trip</dt><dd>{description(receipt)}</dd></div><div><dt>Total</dt><dd>{money(receipt.amount)}</dd></div></dl><p className="small">Demo reservation only. No ticket, hotel voucher, real charge or refund.</p></div>}
    <p className="small mt-4">Your session cookie identifies these demo reservations. Clearing it or using a different browser starts a new session. No account or personal details are required.</p>
  </section></main><BookingFooter/></>;
}
