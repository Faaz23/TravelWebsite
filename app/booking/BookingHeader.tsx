"use client";
import {useLocale,LanguageSwitch} from "../Locale";
import Link from "next/link";
export function BookingHeader({active}:{active:"search"|"history"|"live"|"account"|"docs"}){
  const {t}=useLocale();
  return <header className="site-header"><div className="nav-wrap booking-nav">
    <Link href="/" className="brand"><img src="/travelite/logo.png" alt="" width="45" height="45"/><span>Travelite</span></Link>
    <nav aria-label="Main navigation">
      <Link href="/">{t("Explore")}</Link><Link href="/travel" aria-current={active==="live"?"page":undefined}>{t("Real travel search")}</Link><Link href="/booking" aria-current={active==="search"?"page":undefined}>{t("Flights & hotels")}</Link><Link href="/bookings" aria-current={active==="history"?"page":undefined}>{t("Bookings")}</Link>
    <Link href="/account" className="account-link" aria-current={active==="account"?"page":undefined}>{t("Account")}</Link><LanguageSwitch/></nav>
    <Link href="/#plan" className="nav-cta">{t("Plan itinerary")}</Link>
  </div></header>;
}
export function BookingFooter(){const {t}=useLocale();return <footer><div className="footer-inner"><Link href="/" className="brand"><img src="/travelite/logo.png" alt="" width="38" height="38"/>Travelite</Link><p>{t("Portfolio demo · Fictional travel offers · No real reservations")}</p><Link href="/docs">{t("API docs")}</Link><a href="https://github.com/Faaz23/TravelWebsite">{t("Source code")}</a></div></footer>;}
