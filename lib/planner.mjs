import catalog from './catalog.json' with {type:'json'};
export {catalog};
export function todayISO() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
function resolveDestination(input) {
  const known=catalog.find(d=>d.id===input.destinationId);if(known)return known;
  const c=input.customCity;
  if(!c||!Number.isSafeInteger(c.id)||c.id<1||input.destinationId!==`geo-${c.id}`||typeof c.name!=="string"||!c.name.trim()||c.name.length>150||typeof c.country!=="string"||c.country.length>150)return undefined;
  return {id:input.destinationId,name:c.name.trim(),country:c.country,region:"Worldwide",image:"hero.jpg",daily:100,flight:250,description:"Generic planning estimate, not local price data.",activities:["Explore the city centre","Visit a museum or cultural attraction","Discover local food and markets","Explore parks and public spaces","Choose a day trip or leisure activity"]};
}
export function validateTrip(input, today = todayISO()) {
  if (!input || typeof input !== 'object') throw new Error('Trip details are required.');
  const {origin,destinationId,departure,days,travelers} = input;
  if (typeof origin !== 'string' || origin.trim().length < 2 || origin.trim().length > 80) throw new Error('Enter a departure city (2–80 characters).');
  const destination = resolveDestination(input);
  if (!destination) throw new Error('Choose a destination from the catalogue.');
  if (typeof departure !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(departure) || !Number.isFinite(Date.parse(departure)) || new Date(departure).toISOString().slice(0,10) !== departure || departure < today) throw new Error('Choose a valid departure date today or later.');
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('Choose 1–30 days.');
  if (!Number.isInteger(travelers) || travelers < 1 || travelers > 9) throw new Error('Choose 1–9 travelers.');
  return {origin:origin.trim(),destinationId,departure,days,travelers};
}
export function quoteTrip(input, today = todayISO()) {
  const trip = validateTrip(input,today);
  const destination = resolveDestination(input);
  const transport = destination.flight * trip.travelers;
  const stay = destination.daily * trip.days * trip.travelers;
  return {trip, destination, transport, stay, total:transport+stay, currency:'EUR', estimated:true};
}
export function makeItinerary(destination,days) {
  return Array.from({length:days},(_,i)=>({day:i+1,activity:destination.activities[i % destination.activities.length]}));
}
