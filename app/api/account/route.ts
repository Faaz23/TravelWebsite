import type {NextRequest} from "next/server";
import {BookingError} from "../../../lib/booking.mjs";
import {readAccountSession,registerAccount,loginAccount,revokeAccountSession,editAccount} from "../../../lib/accounts.mjs";
import {body,respond} from "../../../lib/booking-http";
export const runtime="nodejs";
const name="travelite_account";
const token=(r:NextRequest)=>r.cookies.get(name)?.value;
function cookie(request:NextRequest,value:string,expire=false){
  return {name,value,httpOnly:true,sameSite:"lax" as const,secure:request.nextUrl.protocol==="https:"||process.env.TRAVELITE_PUBLIC_URL?.startsWith("https:")===true,path:"/",maxAge:expire?0:60*60*24*7};
}
function error(e:unknown){
  if(e instanceof BookingError)return respond({error:e.message},undefined,undefined,e.status);
  console.error("Travelite account service error",e instanceof Error?e.name:"Unknown");
  return respond({error:"Account service unavailable. Please try again."},undefined,undefined,503);
}
export async function GET(request:NextRequest){
  try{return respond({account:(await readAccountSession(token(request)))?.account??null});}catch(e){return error(e);}
}
export async function POST(request:NextRequest){
  try{
    const input=await body(request);
    if(input?.action!=="register"&&input?.action!=="login"&&input?.action!=="logout")throw new BookingError("Unsupported account action.");
    if(input.action==="logout"){
      await revokeAccountSession(token(request));
      const response=respond({account:null});response.cookies.set(cookie(request,"",true));return response;
    }
    const result=input.action==="register"?await registerAccount(input):await loginAccount(input);
    await revokeAccountSession(token(request));
    const response=respond({account:result.account},undefined,undefined,input.action==="register"?201:200);
    response.cookies.set(cookie(request,result.token));return response;
  }catch(e){return error(e);}
}
export async function PATCH(request:NextRequest){
  try{const input=await body(request);return respond({account:await editAccount(await readAccountSession(token(request)),input?.displayName)});}catch(e){return error(e);}
}
