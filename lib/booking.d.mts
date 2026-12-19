export type FlightSearch={kind:'flight';from:string;to:string;tripType:'one-way'|'round-trip';departure:string;returnDate:string|null;travelers:number;cabin:'economy'|'business'};
export type HotelSearch={kind:'hotel';city:string;checkIn:string;checkOut:string;guests:number;rooms:number};
export type Search=FlightSearch|HotelSearch;
type BaseOffer={id:string;name:string;subtitle:string;unit:number;amount:number;currency:'EUR';demo:true};
export type FlightOffer=BaseOffer&{kind:'flight';durationMinutes:number;departureTime:string;stops:number;baggage:string};
export type HotelOffer=BaseOffer&{kind:'hotel';stars:number;room:string;amenities:string[];nights:number};
export type Offer=FlightOffer|HotelOffer;
export type PaymentMethod='demo'|'stripe';
export type BookingStatus='confirmed'|'pending'|'cancelled';
export type Booking={id:string;search:Search;offer:Offer;amount:number;status:BookingStatus;paymentMethod:PaymentMethod;createdAt:string};
export const airports:{code:string;city:string;country:string;lat:number;lon:number}[];
export const hotelCities:{id:string;name:string;country:string;rate:number}[];
export class BookingError extends Error{status:number;constructor(message:string,status?:number);}
export function validateSearch(input:unknown,today?:string):Search;
export function searchOffers(input:unknown,today?:string):{search:Search;offers:Offer[]};
export function resolveOffer(input:unknown,today?:string):{search:Search;offer:Offer;paymentMethod:PaymentMethod;requestId:string};
