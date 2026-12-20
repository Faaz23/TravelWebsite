"use client";
import {useEffect,useState} from "react";
import type {FormEvent} from "react";
import Link from "next/link";
import {BookingHeader,BookingFooter} from "../booking/BookingHeader";
import {useLocale} from "../Locale";
import type {Account} from "../../lib/accounts.mjs";
async function request(method="GET",input?:unknown){
  const res=await fetch("/api/account",{method,cache:"no-store",...(input?{headers:{"Content-Type":"application/json"},body:JSON.stringify(input)}:{})});
  const data=await res.json();
  if(!res.ok)throw new Error(data.error||"Account service unavailable.");
  return data as {account:Account|null};
}
export default function AccountPage(){
  const {t}=useLocale();
  const [account,setAccount]=useState<Account|null>(null);
  const [loading,setLoading]=useState(true);
  const [mode,setMode]=useState<"login"|"register">("login");
  const [username,setUsername]=useState("");
  const [displayName,setDisplayName]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    let active=true;
    request().then(data=>{if(active){setAccount(data.account);setDisplayName(data.account?.displayName??"");}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);
  async function submit(e:FormEvent){
    e.preventDefault();if(busy)return;setBusy(true);setError("");setNotice("");
    try{
      const data=account?await request("PATCH",{displayName}):await request("POST",{action:mode,username,password,...(mode==="register"?{displayName:displayName||username}:{})});
      setAccount(data.account);setDisplayName(data.account?.displayName??"");setPassword("");setNotice(account?"Profile updated.":"Signed in successfully.");
    }catch(e){setError(e instanceof Error?e.message:"Account service unavailable.");}
    finally{setBusy(false);}
  }
  async function logout(){
    setBusy(true);setError("");setNotice("");
    try{await request("POST",{action:"logout"});setAccount(null);setUsername("");setDisplayName("");setPassword("");setMode("login");setNotice("Signed out.");}
    catch(e){setError(e instanceof Error?e.message:"Account service unavailable.");}finally{setBusy(false);}
  }
  return <><BookingHeader active="account"/><main className="booking-main account-main">
    <section className="booking-hero"><div className="booking-hero-inner"><h1>{t("Your Travelite account")}</h1><p>{t("Sign in to keep your demo reservations across devices. Guest mode remains available.")}</p></div></section>
    <section className="section account-section">
      <div className="account-panel">
        {loading?<p role="status">{t("Loading account…")}</p>:<>
          {account?<><h2>{t("My profile")}</h2><p className="small">{t("Username")}: {account.username}</p>
          <form onSubmit={submit}><label>{t("Display name")}<input autoComplete="nickname" value={displayName} maxLength={60} required onChange={e=>setDisplayName(e.target.value)}/></label>
            <button type="submit" className="primary" disabled={busy}>{t("Save profile")}</button></form>
            <div className="account-actions"><Link href="/bookings" className="secondary">{t("View my bookings →")}</Link><button type="button" className="text-link" disabled={busy} onClick={logout}>{t("Sign out")}</button></div>
          </>:<>
            <div className="account-tabs" role="group" aria-label={t("Account access")}><button type="button" aria-pressed={mode==="login"} onClick={()=>{setMode("login");setError("");setNotice("");}}>{t("Sign in")}</button><button type="button" aria-pressed={mode==="register"} onClick={()=>{setMode("register");setError("");setNotice("");}}>{t("Create account")}</button></div>
            <form onSubmit={submit}><label>{t("Username")}<input autoComplete="username" required minLength={3} maxLength={30} value={username} onChange={e=>setUsername(e.target.value)}/></label>
              {mode==="register"&&<label>{t("Display name")}<input autoComplete="nickname" maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label>}
              <label>{t("Password")}<input type="password" autoComplete={mode==="register"?"new-password":"current-password"} required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>
              {mode==="register"&&<p className="small">{t("Use a fictional username and a unique password with at least 12 characters. No email address is required.")}</p>}
              <button type="submit" className="primary" disabled={busy}>{t(busy?"Please wait…":mode==="login"?"Sign in":"Create account")}</button>
            </form>
            <p className="small">{t("Account and guest reservations are kept separate. Sign out to return to your original guest session.")}</p>
            <Link href="/booking" className="text-link">{t("Continue as guest →")}</Link>
          </>}
          {error&&<p role="alert" className="error">{t(error)}</p>}{notice&&<p role="status" className="notice">{t(notice)}</p>}
        </>}
      </div>
    </section>
  </main><BookingFooter/></>;
}
