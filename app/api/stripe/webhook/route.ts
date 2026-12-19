import type {NextRequest} from "next/server";
import type Stripe from "stripe";
import {stripeClient,stripeEnabled} from "../../../../lib/stripe-test";
import {confirmStripe} from "../../../../lib/booking-db.mjs";
import {respond,failure} from "../../../../lib/booking-http";
export const runtime="nodejs";
export async function POST(request:NextRequest){
  const secret=process.env.STRIPE_WEBHOOK_SECRET;
  const signature=request.headers.get("stripe-signature");
  if(!stripeEnabled()||!secret)return respond({error:"Test webhook unavailable."},undefined,undefined,503);
  if(!signature)return respond({error:"Invalid signature."},undefined,undefined,400);
  let event:Stripe.Event;
  try{event=stripeClient().webhooks.constructEvent(await request.text(),signature,secret);}
  catch{return respond({error:"Invalid signature."},undefined,undefined,400);}
  try{
    if(!event.livemode&&event.type==="checkout.session.completed"){
      const checkout=event.data.object;
      if(checkout.payment_status==="paid"&&!await confirmStripe(checkout))return respond({error:"Booking not ready for confirmation."},undefined,undefined,409);
    }
    return respond({received:true});
  }catch(e){return failure(e);}
}
