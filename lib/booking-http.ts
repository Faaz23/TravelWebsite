import {NextRequest,NextResponse} from "next/server";
import {randomBytes} from "node:crypto";
import {BookingError} from "./booking.mjs";
import {ownerHash} from "./booking-db.mjs";
import {readAccountSession} from "./accounts.mjs";

const cookieName="travelite_session";
export async function session(request:NextRequest){
  const account=await readAccountSession(request.cookies.get("travelite_account")?.value);
  if(account)return {owner:account.owner,token:"",isNew:false};
  const existing=request.cookies.get(cookieName)?.value;
  const token=existing&&/^[a-f0-9]{64}$/.test(existing)?existing:randomBytes(32).toString("hex");
  return {owner:ownerHash(token),token,isNew:token!==existing};
}
export function respond(value:unknown,request?:NextRequest,guest?:Awaited<ReturnType<typeof session>>,status=200){
  const result=NextResponse.json(value,{status,headers:{"Cache-Control":"no-store"}});
  if(request&&guest?.isNew)result.cookies.set(cookieName,guest.token,{httpOnly:true,sameSite:"lax",secure:request.nextUrl.protocol==="https:"||process.env.TRAVELITE_PUBLIC_URL?.startsWith("https:")===true,path:"/",maxAge:60*60*24*30});
  return result;
}
export async function body(request:NextRequest){
  const origin=request.headers.get("origin");
  const host=request.headers.get("host");
  if(origin&&origin!==request.nextUrl.origin&&origin!==process.env.TRAVELITE_PUBLIC_URL&&!(host&&origin===`https://${host}`)&&!(host&&origin===`http://${host}`))throw new BookingError("Cross-origin request rejected.",403);
  if(!request.headers.get("content-type")?.startsWith("application/json"))throw new BookingError("Expected JSON.",415);
  const length=Number(request.headers.get("content-length")||0);
  if(length>16000)throw new BookingError("Request is too large.",413);
  const raw=await request.text();
  if(raw.length>16000)throw new BookingError("Request is too large.",413);
  try{return JSON.parse(raw);}catch{throw new BookingError("Invalid JSON.");}
}
export function failure(e:unknown){
  if(e instanceof BookingError)return respond({error:e.message},undefined,undefined,e.status);
  console.error("Travelite booking service error",e instanceof Error?e.name:"Unknown");
  return respond({error:"Booking service unavailable. Please try again."},undefined,undefined,503);
}
