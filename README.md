# Travelite | Travel website prototype

A multi-page travel discovery website exploring destination browsing, trip planning and booking interfaces using vanilla web technologies.

## Highlights

- Destination and attraction listings with photographs and external information links
- Travel itinerary interface
- Trip booking form and client-side confirmation
- Experimental flight-data integration

## Stack

HTML · CSS · JavaScript · Browser localStorage · Aviationstack API (experimental integration)

## Explore locally

Clone the repository and serve its contents with a local static development server. Open `index.html` to navigate the destination pages and booking interface.

```bash
git clone https://github.com/Faaz23/TravelWebsite.git
cd TravelWebsite
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). Python is only needed for this suggested local server; it is not an application dependency.

## Project status

This is a frontend travel-planning prototype, not a live reservation system. The booking confirmation is simulated; no flights, accommodations or payments are purchased. Flight-data availability depends on the external API and its configuration. The older source includes an inline API credential that should be revoked/rotated and moved to a server-side integration before use. Do not enter real private booking details.

The project is retained as an example of multi-page web UI development.
