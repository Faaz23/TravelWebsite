import { NextResponse } from "next/server";
import { quoteTrip } from "../../../lib/planner.mjs";
export async function POST(request:Request) {
  let input:unknown;
  try {input=await request.json();} catch {return NextResponse.json({error:"Invalid JSON."},{status:400});}
  try {
    const quote=quoteTrip(input);
    const service=process.env.TRAVELITE_API_URL;
    if (!service || quote.trip.destinationId.startsWith("geo-")) return NextResponse.json(quote);
    const response=await fetch(new URL("/api/quote",service),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(quote.trip),signal:AbortSignal.timeout(6000),cache:"no-store"});
    if (!response.ok) return NextResponse.json({error:"Travel service could not calculate your estimate. Try again."},{status:502});
    return NextResponse.json(await response.json());
  } catch(error) {
    if (error instanceof Error && (error.name==="TimeoutError" || error instanceof TypeError)) return NextResponse.json({error:"Travel service is unavailable. Try again."},{status:503});
    return NextResponse.json({error:error instanceof Error?error.message:"Invalid request."},{status:400});
  }
}
