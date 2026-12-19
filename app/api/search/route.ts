import type {NextRequest} from "next/server";
import {searchOffers} from "../../../lib/booking.mjs";
import {body,failure,respond} from "../../../lib/booking-http";
export async function POST(request:NextRequest){
  try{return respond(searchOffers(await body(request)));}
  catch(e){return failure(e);}
}
