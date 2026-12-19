import Link from "next/link";
export function BookingHeader({active}:{active:"search"|"history"|"live"}){
  return <header className="site-header"><div className="nav-wrap booking-nav">
    <Link href="/" className="brand"><img src="/travelite/logo.png" alt="" width="45" height="45"/><span>Travelite</span></Link>
    <nav aria-label="Main navigation">
      <Link href="/">Explore</Link><Link href="/travel" aria-current={active==="live"?"page":undefined}>Real travel search</Link><Link href="/booking" aria-current={active==="search"?"page":undefined}>Flights &amp; hotels</Link><Link href="/bookings" aria-current={active==="history"?"page":undefined}>Bookings</Link>
    </nav>
    <Link href="/#plan" className="nav-cta">Plan itinerary</Link>
  </div></header>;
}
export function BookingFooter(){return <footer><div className="footer-inner"><Link href="/" className="brand"><img src="/travelite/logo.png" alt="" width="38" height="38"/>Travelite</Link><p>Portfolio demo · Fictional travel offers · No real reservations</p><a href="https://github.com/Faaz23/TravelWebsite">Source code</a></div></footer>;}
