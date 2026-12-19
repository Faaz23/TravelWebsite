export interface Destination {id:string;name:string;country:string;region:string;image:string;daily:number;flight:number;description:string;activities:string[]}
export interface Trip {origin:string;destinationId:string;departure:string;days:number;travelers:number}
export interface Quote {trip:Trip;destination:Destination;transport:number;stay:number;total:number;currency:'EUR';estimated:true}
export const catalog: Destination[];
export function todayISO():string;
export function validateTrip(input:unknown,today?:string):Trip;
export function quoteTrip(input:unknown,today?:string):Quote;
export function makeItinerary(destination:Destination,days:number):{day:number;activity:string}[];
