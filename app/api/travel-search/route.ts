import type {NextRequest} from "next/server";
import {body,failure,respond} from "../../../lib/booking-http";
import {BookingError} from "../../../lib/booking.mjs";
import {providerMode,searchTravel} from "../../../lib/duffel-search.mjs";
export const runtime="nodejs";
// A deliberately small per-process budget. Public deployments require stronger distributed limits.
let windowStart=0,searches=0;
export async function GET(){return respond({mode:providerMode()});}
export async function POST(request:NextRequest){
  try{
    const input=await body(request),mode=providerMode();
    if(mode==="live"||mode==="sandbox"){
      const now=Date.now();if(now-windowStart>=60000){windowStart=now;searches=0;}
      if(searches>=12)throw new BookingError("Travel search limit reached. Try again in a minute.",429);
      searches++;
    }
    return respond(await searchTravel(input));
  }catch(e){return failure(e);}
}
