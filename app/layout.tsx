import type { Metadata } from "next";
import "./globals.css";
import {LocaleProvider} from "./Locale";
export const metadata: Metadata = {title:"Travelite | Plan your next journey",description:"Explore destinations, estimate a travel budget and plan a demo itinerary."};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body><LocaleProvider>{children}</LocaleProvider></body></html>;
}
