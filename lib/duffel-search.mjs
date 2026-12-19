import {BookingError} from './booking.mjs';
import {validateLiveSearch,externalSearchLinks,liveCities} from './live-travel.mjs';
const base='https://api.duffel.com';
const text=(v,fallback='')=>typeof v==='string'?v.slice(0,200):fallback;
const decimal=v=>typeof v==='string'&&/^\d{1,12}(\.\d{1,4})?$/.test(v)?v:null;
const currency=v=>typeof v==='string'&&/^[A-Z]{3}$/.test(v)?v:null;
const time=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)?v.slice(0,40):null;
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
export function providerMode(env=process.env){
  const token=env.DUFFEL_ACCESS_TOKEN||'';
  if(/^duffel_test_[A-Za-z0-9_-]+$/.test(token))return 'sandbox';
  if(/^duffel_live_[A-Za-z0-9_-]+$/.test(token))return env.DUFFEL_ENABLE_LIVE_SEARCH==='true'?'live':'locked';
  return 'external';
}
function providerError(status){
  if(status===401||status===403)return new BookingError('Duffel rejected the token or this account lacks access to the selected service. Check the provider dashboard.',502);
  if(status===429)return new BookingError('The travel provider rate limit was reached. Please try again later.',429);
  if(status===400||status===422)return new BookingError('The travel provider rejected these search details. Check the dates, airports and travelers.',422);
  return new BookingError('The travel provider is temporarily unavailable. Try again or use the external search links.',502);
}
async function request(path,token,fetcher,body){
  let response;
  try{
    response=await fetcher(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Duffel-Version':'v2',Accept:'application/json','Content-Type':'application/json'},...(body?{body:JSON.stringify({data:body})}:{}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(32000)});
  }catch{throw new BookingError('The provider could not be reached. Try again or search externally.',502);}
  if(!response.ok)throw providerError(response.status);
  try{const json=await response.json();if(!json||!('data' in json))throw Error();return json;}
  catch{throw new BookingError('The provider returned an unexpected response.',502);}
}
function flightOffer(raw,mode){
  if(!raw||typeof raw!=='object'||raw.live_mode!==undefined&&raw.live_mode!==(mode==='live'))return null;
  const amount=decimal(raw.total_amount),ccy=currency(raw.total_currency);
  if(!amount||!ccy||typeof raw.id!=='string'||!Array.isArray(raw.slices)||!raw.slices.length)return null;
  const slices=raw.slices.map(s=>{
    if(!Array.isArray(s?.segments)||!s.segments.length)return null;
    const segments=s.segments.map(seg=>{
      const origin=text(seg.origin?.iata_code),destination=text(seg.destination?.iata_code),departure=time(seg.departing_at),arrival=time(seg.arriving_at);
      if(!origin||!destination||!departure||!arrival)return null;
      const airline=text(seg.marketing_carrier?.name,text(seg.operating_carrier?.name,'Airline'));
      const code=text(seg.marketing_carrier?.iata_code),number=text(seg.marketing_carrier_flight_number);
      return {origin,destination,departure,arrival,airline,flightNumber:code&&number?code+number:null};
    });
    if(segments.some(s=>!s))return null;
    return {origin:segments[0].origin,destination:segments.at(-1).destination,departure:segments[0].departure,arrival:segments.at(-1).arrival,duration:text(s.duration)||null,stops:segments.length-1,segments};
  });
  if(slices.some(s=>!s))return null;
  return {id:raw.id,kind:'flight',name:text(raw.owner?.name,'Airline offer'),amount,currency:ccy,expiresAt:time(raw.expires_at),slices};
}
function accommodationPhoto(raw){
  if(typeof raw!=='string')return null;
  try{const url=new URL(raw);return url.protocol==='https:'&&(url.hostname==='assets.duffel.com'||url.hostname.endsWith('.duffel.com'))?url.toString():null}catch{return null}
}
function hotelOffer(raw){
  if(!raw||typeof raw!=='object')return null;
  const a=raw.accommodation,amount=decimal(raw.cheapest_rate_total_amount),ccy=currency(raw.cheapest_rate_currency);
  if(!a||!amount||!ccy||typeof raw.id!=='string'||typeof a.name!=='string')return null;
  const addr=a.location?.address;
  const address=[addr?.line_one,addr?.city_name,addr?.country_code].filter(v=>typeof v==='string').join(', ').slice(0,250);
  return {id:raw.id,kind:'hotel',name:text(a.name),amount,currency:ccy,expiresAt:time(raw.expires_at),address,
    stars:num(a.rating,1,5),reviewScore:num(a.review_score,1,10),reviewCount:num(a.review_count,0,10000000),image:accommodationPhoto(a.photos?.[0]?.url),
    dueAtProperty:decimal(raw.cheapest_rate_due_at_accommodation_amount),dueCurrency:currency(raw.cheapest_rate_due_at_accommodation_currency)};
}
export async function searchTravel(input,{env=process.env,fetcher=fetch,today}={}){
  const search=validateLiveSearch(input,today),mode=providerMode(env),links=externalSearchLinks(search);
  if(mode==='locked'||mode==='external')return {search,mode,links,offers:[],truncated:false};
  const token=env.DUFFEL_ACCESS_TOKEN;
  if(search.kind==='flight'){
    const slices=[{origin:search.from,destination:search.to,departure_date:search.departure}];
    if(search.returnDate)slices.push({origin:search.to,destination:search.from,departure_date:search.returnDate});
    const result=await request('/air/offer_requests?return_offers=false&supplier_timeout=20000',token,fetcher,{slices,passengers:Array.from({length:search.travelers},()=>({type:'adult'})),cabin_class:search.cabin,max_connections:2});
    const id=result.data?.id;
    if(typeof id!=='string'||!/^orq_[A-Za-z0-9_-]+$/.test(id)||result.data.live_mode!==(mode==='live'))throw new BookingError('The provider returned an unexpected search mode or response.',502);
    const q=new URLSearchParams({offer_request_id:id,limit:'50',sort:'total_amount',max_connections:'2'});
    const found=await request('/air/offers?'+q,token,fetcher);
    if(!Array.isArray(found.data))throw new BookingError('The provider returned an unexpected flight response.',502);
    return {search,mode,links,offers:found.data.slice(0,50).map(o=>flightOffer(o,mode)).filter(Boolean),truncated:!!found.meta?.after||found.data.length>50};
  }
  const city=liveCities.find(c=>c.id===search.city);
  const found=await request('/stays/search',token,fetcher,{location:{radius:12,geographic_coordinates:{latitude:city.latitude,longitude:city.longitude}},check_in_date:search.checkIn,check_out_date:search.checkOut,guests:Array.from({length:search.guests},()=>({type:'adult'})),rooms:search.rooms});
  if(!Array.isArray(found.data?.results))throw new BookingError('The provider returned an unexpected hotel response.',502);
  const offers=found.data.results.map(hotelOffer).filter(Boolean);
  return {search,mode,links,offers:offers.slice(0,50),truncated:offers.length>50};
}
