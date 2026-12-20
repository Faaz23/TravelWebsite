"use client";
import {useState} from "react";
import {BookingHeader,BookingFooter} from "../booking/BookingHeader";
import spec from "../../public/openapi.json";
import {useLocale} from "../Locale";
type Operation={summary:string;description:string;responses:Record<string,{description:string}>;requestBody?:unknown};
const endpoints=Object.entries(spec.paths).flatMap(([path,methods])=>Object.entries(methods).map(([method,op])=>({path,method,op:op as Operation})));
export default function Docs(){
  const {t}=useLocale();
  const [output,setOutput]=useState("");
  const [busy,setBusy]=useState(false);
  async function tryQuote(){
    setBusy(true);setOutput("");
    try{
      const departure=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
      const response=await fetch("/api/quote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({origin:"Berlin",destinationId:"paris",departure,days:5,travelers:1})});
      setOutput(response.status+"\n"+JSON.stringify(await response.json(),null,2));
    }catch{setOutput("Request failed.");}finally{setBusy(false);}
  }
  return <><BookingHeader active="docs"/><main className="booking-main"><section className="booking-hero"><div className="booking-hero-inner"><h1>{t("API documentation")}</h1><p>{t("OpenAPI 3.1 reference for Travelite search, planning, accounts and demo bookings.")}</p></div></section>
  <section className="section api-reference"><div className="section-heading"><div><h2>Travelite API</h2><p>OpenAPI 3.1 · v{spec.info.version}</p></div><a className="secondary" href="/openapi.json" target="_blank" rel="noreferrer">OpenAPI JSON ↗</a></div>
    {endpoints.map(({method,path,op})=><details className="api-operation" key={method+path}><summary><span className={"api-method api-"+method}>{method.toUpperCase()}</span><strong>{path}</strong><span>{op.summary}</span></summary><div className="api-operation-body"><p>{op.description}</p>{!!op.requestBody&&<><h3>Request schema</h3><pre>{JSON.stringify(op.requestBody,null,2)}</pre></>}<h3>Responses</h3>{Object.entries(op.responses).map(([code,res])=><p key={code}><code>{code}</code> · {res.description}</p>)}</div></details>)}
    <div className="panel api-example"><h3>{t("Try an itinerary estimate")}</h3><p className="small">{t("Uses a future date and sample budget. No account, payment or provider request is needed.")}</p><button className="primary" type="button" disabled={busy} onClick={tryQuote}>{t(busy?"Please wait…":"Run example")}</button>{output&&<pre role="status">{output}</pre>}</div>
  </section></main><BookingFooter/></>;
}
