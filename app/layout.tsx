import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"Travelite | Plan your next journey",description:"Explore destinations, estimate a travel budget and plan a demo itinerary."};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
