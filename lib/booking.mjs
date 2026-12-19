// Fictional, deterministic inventory. Never presented as live airline/hotel availability.
import {todayISO} from './planner.mjs';
export const airports = [
  {code:'BER',city:'Berlin',country:'Germany',lat:52.37,lon:13.50},
  {code:'HAM',city:'Hamburg',country:'Germany',lat:53.63,lon:9.99},
  {code:'FRA',city:'Frankfurt',country:'Germany',lat:50.04,lon:8.56},
  {code:'MUC',city:'Munich',country:'Germany',lat:48.35,lon:11.79},
  {code:'CDG',city:'Paris',country:'France',lat:49.01,lon:2.55},
  {code:'LHR',city:'London',country:'United Kingdom',lat:51.47,lon:-0.45},
  {code:'FCO',city:'Rome',country:'Italy',lat:41.80,lon:12.25},
  {code:'DEL',city:'Delhi',country:'India',lat:28.56,lon:77.10},
  {code:'SYD',city:'Sydney',country:'Australia',lat:-33.95,lon:151.18},
  {code:'CAI',city:'Cairo',country:'Egypt',lat:30.12,lon:31.41},
  {code:'YYZ',city:'Toronto',country:'Canada',lat:43.68,lon:-79.63},
  {code:'GIG',city:'Rio de Janeiro',country:'Brazil',lat:-22.81,lon:-43.25}
];
export const hotelCities = [
  {id:'berlin',name:'Berlin',country:'Germany',rate:78},
  {id:'hamburg',name:'Hamburg',country:'Germany',rate:74},
  {id:'paris',name:'Paris',country:'France',rate:96},
  {id:'london',name:'London',country:'United Kingdom',rate:110},
  {id:'rome',name:'Rome',country:'Italy',rate:72},
  {id:'agra',name:'Agra',country:'India',rate:32},
  {id:'sydney',name:'Sydney',country:'Australia',rate:104},
  {id:'cairo',name:'Cairo',country:'Egypt',rate:40},
  {id:'niagara',name:'Niagara Falls',country:'Canada',rate:93},
  {id:'rio',name:'Rio de Janeiro',country:'Brazil',rate:56}
];
export class BookingError extends Error {
  constructor(message,status=400){super(message);this.status=status;}
}
const invalid = (message) => { throw new BookingError(message); };
const isDate = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
const diffDays = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/86400000);
function futureDate(value,today,label){
  if(!isDate(value)||value<today||diffDays(today,value)>365) invalid(label+' must be within the next 365 days.');
  return value;
}
function count(value,min,max,label) {
  if(!Number.isInteger(value)||value<min||value>max) invalid(label+' must be '+min+'–'+max+'.');
  return value;
}
const airport = code => airports.find(a=>a.code===code);
const city = id => hotelCities.find(c=>c.id===id);
export function validateSearch(input,today=todayISO()){
  if(!input||typeof input!=='object') invalid('Search details are required.');
  if(input.kind==='flight'){
    const from=airport(input.from), to=airport(input.to);
    if(!from||!to||from.code===to.code) invalid('Choose two different valid airports.');
    if(!['one-way','round-trip'].includes(input.tripType)) invalid('Choose one-way or round-trip.');
    if(!['economy','business'].includes(input.cabin)) invalid('Choose a cabin class.');
    const departure=futureDate(input.departure,today,'Departure');
    const returning=input.tripType==='round-trip'?futureDate(input.returnDate,today,'Return date'):null;
    if(returning&&returning<=departure) invalid('Return date must be after departure.');
    return {kind:'flight',from:from.code,to:to.code,tripType:input.tripType,departure,returnDate:returning,travelers:count(input.travelers,1,6,'Travelers'),cabin:input.cabin};
  }
  if(input.kind==='hotel'){
    if(!city(input.city)) invalid('Choose a city.');
    const checkIn=futureDate(input.checkIn,today,'Check-in'),checkOut=futureDate(input.checkOut,today,'Check-out');
    if(diffDays(checkIn,checkOut)<1||diffDays(checkIn,checkOut)>30) invalid('Stay length must be 1–30 nights.');
    const guests=count(input.guests,1,12,'Guests'),rooms=count(input.rooms,1,6,'Rooms');
    if(guests>rooms*2||rooms>guests) invalid('Choose enough rooms for up to two guests per room.');
    return {kind:'hotel',city:input.city,checkIn,checkOut,guests,rooms};
  }
  invalid('Choose flights or hotels.');
}
function distance(a,b){
  const rad=x=>x*Math.PI/180;
  const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function searchOffers(input,today=todayISO()){
  const search=validateSearch(input,today);
  if(search.kind==='flight'){
    const from=airport(search.from),to=airport(search.to),km=distance(from,to);
    const base=65+Math.round(km*0.075),cabin=search.cabin==='business'?2.4:1;
    const variants=[
      {id:'sky',name:'Skyline Air',time:'07:40',stops:km>8000?1:0,factor:1.04,bag:'Cabin + 20 kg checked bag'},
      {id:'blue',name:'Bluewing Airways',time:'12:15',stops:km>4000?1:0,factor:1.24,bag:'Cabin + 23 kg checked bag'},
      {id:'aurora',name:'Aurora Connect',time:'16:55',stops:1,factor:.81,bag:'Personal item + cabin bag'},
      {id:'horizon',name:'Horizon Air Demo',time:'19:20',stops:km>8000?1:0,factor:1.15,bag:'Cabin + 20 kg checked bag'}
    ];
    return {search,offers:variants.map(v=>{
      const unit=Math.round(base*v.factor*cabin)*100,legs=search.tripType==='round-trip'?2:1;
      const durationMinutes=Math.ceil((km/760*60+45+v.stops*125)/5)*5;
      return {id:v.id,kind:'flight',name:v.name,subtitle:from.city+' ('+from.code+') → '+to.city+' ('+to.code+')',unit,amount:unit*search.travelers*legs,durationMinutes,departureTime:v.time,stops:v.stops,baggage:v.bag,currency:'EUR',demo:true};
    })};
  }
  const place=city(search.city),nights=diffDays(search.checkIn,search.checkOut);
  const variants=[
    {id:'citylight',name:'Citylight Rooms',stars:3,factor:.8,location:'City centre',room:'Standard double',amenities:['Wi-Fi','Breakfast available']},
    {id:'atlas',name:'Atlas Boutique Hotel',stars:4,factor:1.12,location:'Historic district',room:'Superior double',amenities:['Wi-Fi','Breakfast included','Free cancellation']},
    {id:'harbor',name:'Harbor Grand Suites',stars:5,factor:1.6,location:'Central neighbourhood',room:'Deluxe double',amenities:['Wi-Fi','Breakfast included','Pool','Free cancellation']},
    {id:'garden',name:'Garden Residence',stars:4,factor:.96,location:'Residential district',room:'Comfort double',amenities:['Wi-Fi','Kitchenette','Free cancellation']}
  ];
  return {search,offers:variants.map(v=>{
    const unit=Math.round(place.rate*v.factor)*100;
    return {id:v.id,kind:'hotel',name:v.name,subtitle:place.name+', '+place.country+' · '+v.location,unit,amount:unit*nights*search.rooms,stars:v.stars,room:v.room,amenities:v.amenities,nights,currency:'EUR',demo:true};
  })};
}
export function resolveOffer(input,today=todayISO()){
  if(!input||typeof input!=='object') invalid('Booking details are required.');
  if(!['demo','stripe'].includes(input.paymentMethod)) invalid('Choose a payment method.');
  if(typeof input.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.requestId)) invalid('A valid request ID is required.');
  const result=searchOffers(input.search,today),offer=result.offers.find(x=>x.id===input.offerId);
  if(!offer) invalid('Choose an available demo offer.');
  return {search:result.search,offer,paymentMethod:input.paymentMethod,requestId:input.requestId};
}
