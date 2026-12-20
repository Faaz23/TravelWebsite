import type {NextRequest} from "next/server";
import {BookingError,resolveOffer} from "../../../lib/booking.mjs";
import {createBooking,listBookings,publicBooking,getBooking,cancelDemo} from "../../../lib/booking-db.mjs";
import {body,failure,respond,session} from "../../../lib/booking-http";
import {stripeEnabled,startCheckout,verifyCheckout} from "../../../lib/stripe-test";
export const runtime="nodejs";
export async function GET(request:NextRequest){
  try{const guest=await session(request);return respond({bookings:await listBookings(guest.owner),stripeEnabled:stripeEnabled()},request,guest);}
  catch(e){return failure(e);}
}
export async function POST(request:NextRequest){
  try{const guest=await session(request);
    const input=await body(request),resolved=resolveOffer(input);
    if(resolved.paymentMethod==="stripe"&&!stripeEnabled())throw new BookingError("Stripe test mode is not configured.",503);
    const row=await createBooking(guest.owner,resolved);
    if(resolved.paymentMethod==="stripe")return respond(await startCheckout(row,request.url),request,guest,201);
    return respond({booking:publicBooking(row)},request,guest,201);
  }catch(e){return failure(e);}
}
export async function PATCH(request:NextRequest){
  try{const guest=await session(request);
    const input=await body(request);
    if(typeof input?.id!=="string"||input.id.length>60)throw new BookingError("A booking ID is required.");
    if(input.action==="cancel")return respond({booking:await cancelDemo(guest.owner,input.id)},request,guest);
    const row=await getBooking(guest.owner,input.id);
    if(input.action==="verify")return respond({booking:await verifyCheckout(row)},request,guest);
    if(input.action==="resume"&&row.payment_method==="stripe")return respond(await startCheckout(row,request.url),request,guest);
    throw new BookingError("Unsupported booking action.");
  }catch(e){return failure(e);}
}
