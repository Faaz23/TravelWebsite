import {BookingError} from './booking.mjs';
import {todayISO} from './planner.mjs';

export const liveAirports = [
  ['BER','Berlin'],['HAM','Hamburg'],['FRA','Frankfurt'],['MUC','Munich'],['DUS','Düsseldorf'],['CGN','Cologne'],
  ['CDG','Paris Charles de Gaulle'],['ORY','Paris Orly'],['LHR','London Heathrow'],['LGW','London Gatwick'],['AMS','Amsterdam'],
  ['FCO','Rome'],['BCN','Barcelona'],['MAD','Madrid'],['VIE','Vienna'],['ZRH','Zurich'],['CPH','Copenhagen'],['LIS','Lisbon'],
  ['IST','Istanbul'],['DXB','Dubai'],['DOH','Doha'],['DEL','New Delhi'],['BOM','Mumbai'],['MAA','Chennai'],['BLR','Bengaluru'],
  ['SIN','Singapore'],['BKK','Bangkok'],['HND','Tokyo'],['JFK','New York JFK'],['SFO','San Francisco'],['YYZ','Toronto'],['SYD','Sydney'],['CAI','Cairo'],['GIG','Rio de Janeiro']
].map(([code,city])=>({code,city}));
export const liveCities = [
  ['berlin','Berlin','Germany',52.5200,13.4050],['hamburg','Hamburg','Germany',53.5511,9.9937],['rostock','Rostock','Germany',54.0924,12.0991],
  ['munich','Munich','Germany',48.1351,11.5820],['frankfurt','Frankfurt','Germany',50.1109,8.6821],['paris','Paris','France',48.8566,2.3522],
  ['london','London','United Kingdom',51.5072,-0.1276],['amsterdam','Amsterdam','Netherlands',52.3676,4.9041],['rome','Rome','Italy',41.9028,12.4964],
  ['barcelona','Barcelona','Spain',41.3874,2.1686],['madrid','Madrid','Spain',40.4168,-3.7038],['vienna','Vienna','Austria',48.2082,16.3738],
  ['zurich','Zurich','Switzerland',47.3769,8.5417],['copenhagen','Copenhagen','Denmark',55.6761,12.5683],['istanbul','Istanbul','Türkiye',41.0082,28.9784],
  ['dubai','Dubai','United Arab Emirates',25.2048,55.2708],['delhi','Delhi','India',28.6139,77.2090],['mumbai','Mumbai','India',19.0760,72.8777],
  ['chennai','Chennai','India',13.0827,80.2707],['agra','Agra','India',27.1767,78.0081],['bengaluru','Bengaluru','India',12.9716,77.5946],
  ['singapore','Singapore','Singapore',1.3521,103.8198],['bangkok','Bangkok','Thailand',13.7563,100.5018],['tokyo','Tokyo','Japan',35.6762,139.6503],
  ['newyork','New York','United States',40.7128,-74.0060],['toronto','Toronto','Canada',43.6532,-79.3832],['niagara','Niagara Falls','Canada',43.0896,-79.0849],
  ['sydney','Sydney','Australia',-33.8688,151.2093],['cairo','Cairo','Egypt',30.0444,31.2357],['rio','Rio de Janeiro','Brazil',-22.9068,-43.1729]
].map(([id,name,country,latitude,longitude])=>({id,name,country,latitude,longitude}));
const fail=message=>{throw new BookingError(message)};
const isDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const dayDiff=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
function date(value,today,label,max=330){if(!isDate(value)||value<today||dayDiff(today,value)>max)fail(label+' must be within the next '+max+' days.');return value}
function count(v,min,max,label){if(!Number.isInteger(v)||v<min||v>max)fail(label+' must be '+min+'–'+max+'.');return v}
function iata(v){if(typeof v!=='string'||!/^([A-Za-z]{3})$/.test(v.trim()))fail('Use a valid three-letter airport or city code.');return v.trim().toUpperCase()}
export function validateLiveSearch(input,today=todayISO()){
  if(!input||typeof input!=='object')fail('Search details are required.');
  if(input.kind==='flight'){
    const from=iata(input.from),to=iata(input.to);
    if(from===to)fail('Choose two different airports or cities.');
    if(!['round-trip','one-way'].includes(input.tripType))fail('Choose one way or round trip.');
    if(!['economy','premium_economy','business','first'].includes(input.cabin))fail('Choose a cabin class.');
    const departure=date(input.departure,today,'Departure');
    const returnDate=input.tripType==='round-trip'?date(input.returnDate,today,'Return date'):null;
    if(returnDate&&returnDate<departure)fail('Return date must not be before departure.');
    return {kind:'flight',from,to,tripType:input.tripType,departure,returnDate,travelers:count(input.travelers,1,6,'Adults'),cabin:input.cabin};
  }
  if(input.kind==='hotel'){
    if(!liveCities.some(c=>c.id===input.city))fail('Choose a supported destination city.');
    const checkIn=date(input.checkIn,today,'Check-in'),checkOut=date(input.checkOut,today,'Check-out',365);
    if(dayDiff(checkIn,checkOut)<1||dayDiff(checkIn,checkOut)>30)fail('Choose a stay of 1–30 nights.');
    const guests=count(input.guests,1,12,'Adults'),rooms=count(input.rooms,1,6,'Rooms');
    if(rooms>guests||guests>rooms*2)fail('Choose one or two adults per room.');
    return {kind:'hotel',city:input.city,checkIn,checkOut,guests,rooms};
  }
  fail('Choose flights or hotels.');
}
// Public consumer search URLs: no affiliate ID, no API calls or price claims.
export function externalSearchLinks(search){
  if(search.kind==='flight'){
    const datePart=d=>d.slice(2).replaceAll('-','');
    const path='/transport/flights/'+search.from.toLowerCase()+'/'+search.to.toLowerCase()+'/'+datePart(search.departure)+'/'+(search.returnDate?datePart(search.returnDate)+'/':'');
    const sky=new URL(path,'https://www.skyscanner.net');
    sky.search=new URLSearchParams({adultsv2:String(search.travelers),cabinclass:search.cabin,childrenv2:'',rtn:search.returnDate?'1':'0',currency:'EUR'}).toString();
    const google=new URL('https://www.google.com/travel/flights');
    google.searchParams.set('q',`Flights from ${search.from} to ${search.to} on ${search.departure}${search.returnDate?' returning '+search.returnDate:''} for ${search.travelers} adults ${search.cabin.replaceAll('_',' ')}`);
    return [{name:'Skyscanner',url:sky.toString()},{name:'Google Flights',url:google.toString()}];
  }
  const city=liveCities.find(c=>c.id===search.city);
  const booking=new URL('https://www.booking.com/searchresults.html');
  booking.search=new URLSearchParams({ss:city.name+', '+city.country,checkin:search.checkIn,checkout:search.checkOut,group_adults:String(search.guests),no_rooms:String(search.rooms),group_children:'0'}).toString();
  const hotels=new URL('https://www.google.com/travel/hotels');
  hotels.searchParams.set('q',`Hotels in ${city.name}, ${city.country} ${search.checkIn} to ${search.checkOut} for ${search.guests} adults ${search.rooms} rooms`);
  return [{name:'Booking.com',url:booking.toString()},{name:'Google Hotels',url:hotels.toString()}];
}
