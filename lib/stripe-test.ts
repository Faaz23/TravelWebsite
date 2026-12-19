import Stripe from "stripe";
import {BookingError} from "./booking.mjs";
import {attachStripeSession,confirmStripe,publicBooking} from "./booking-db.mjs";
import type {BookingRow} from "./booking-db.mjs";

export const stripeEnabled=()=>/^sk_test_[A-Za-z0-9_]+$/.test(process.env.STRIPE_SECRET_KEY||"");
export function stripeClient(){
  if(!stripeEnabled())throw new BookingError("Stripe test mode is not configured.",503);
  return new Stripe(process.env.STRIPE_SECRET_KEY!,{maxNetworkRetries:1,timeout:10000});
}
function baseURL(requestURL:string){
  const configured=process.env.TRAVELITE_PUBLIC_URL;
  const url=new URL(configured||requestURL);
  if(!configured&&!["localhost","127.0.0.1","[::1]"].includes(url.hostname))throw new BookingError("Set TRAVELITE_PUBLIC_URL before enabling Stripe on a deployed site.",503);
  if(!["https:","http:"].includes(url.protocol))throw new BookingError("Invalid public URL.",503);
  return url.origin;
}
export async function startCheckout(row:BookingRow,requestURL:string){
  if(row.status!=="pending")return {booking:publicBooking(row)};
  const stripe=stripeClient();
  if(row.stripe_session_id){
    const existing=await stripe.checkout.sessions.retrieve(row.stripe_session_id);
    if(existing.payment_status==="paid"&&await confirmStripe(existing))return {booking:{...publicBooking(row),status:"confirmed" as const}};
    if(existing.status==="open"&&existing.url)return {booking:publicBooking(row),checkoutUrl:existing.url};
    throw new BookingError("This test checkout expired. Make a new booking.",409);
  }
  const origin=baseURL(requestURL),offer=JSON.parse(row.offer_json);
  const checkout=await stripe.checkout.sessions.create({
    mode:"payment",allowed_payment_method_types:["card"],client_reference_id:row.id,metadata:{bookingId:row.id},
    line_items:[{quantity:1,price_data:{currency:"eur",unit_amount:row.amount,product_data:{name:"Travelite demo: "+offer.name}}}],
    success_url:origin+"/bookings?checkout=success&booking="+row.id,
    cancel_url:origin+"/bookings?checkout=cancelled&booking="+row.id
  },{idempotencyKey:"travelite-"+row.id});
  if(checkout.livemode!==false||!checkout.url)throw new BookingError("Could not start test checkout.",503);
  const updated=await attachStripeSession(row.id,checkout.id);
  return {booking:publicBooking(updated),checkoutUrl:checkout.url};
}
export async function verifyCheckout(row:BookingRow){
  if(row.status==="confirmed"||row.payment_method!=="stripe"||!row.stripe_session_id)return publicBooking(row);
  const checkout=await stripeClient().checkout.sessions.retrieve(row.stripe_session_id);
  return await confirmStripe(checkout)?{...publicBooking(row),status:"confirmed" as const}:publicBooking(row);
}
