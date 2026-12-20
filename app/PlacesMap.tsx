"use client";
import {useLocale,LanguageSwitch} from "./Locale";
import {useState} from "react";
import {catalog} from "../lib/planner.mjs";
import type {Destination} from "../lib/planner.mjs";

// Hand-positioned against the original illustrative map, not a navigation map.
const pins=[
  {id:"niagara",x:29,y:37},{id:"rio",x:36,y:63},
  {id:"paris",x:47,y:36},{id:"cairo",x:55,y:44},
  {id:"agra",x:66,y:46},{id:"sydney",x:84,y:70},
];
const asset=(file:string)=>"/travelite/"+file;
export default function PlacesMap({onExplore,onPlan}:{onExplore:(name:string)=>void;onPlan:(d:Destination)=>void}){
  const {t}=useLocale();
  const [selected,setSelected]=useState("paris");
  const place=catalog.find(d=>d.id===selected)!;
  return <section className="heritage-places" aria-labelledby="places-title">
    <div className="places-inner">
      <div className="places-heading">
        
        <h2 id="places-title">{t("Places")}</h2>
        <p>{t("Select a place on the map to explore.")}</p>
      </div>
      <div className="places-layout">
        <div className="places-map-column">
          <div className="heritage-map" aria-label="Illustrated world map with featured destinations">
            <img className="heritage-map-bg" src={asset("hero2.jpg")} alt="" width="710" height="444" loading="lazy"/>
            {pins.map(pin=>{
              const d=catalog.find(item=>item.id===pin.id)!;
              return <button key={pin.id} type="button" className="map-marker" style={{left:pin.x+"%",top:pin.y+"%"}} aria-label={"Show "+d.name+" on map"} aria-pressed={selected===pin.id} onClick={()=>setSelected(pin.id)}>
                <span className="map-dot" aria-hidden="true"/>
                <span className="map-pin-label">{d.name}</span>
              </button>;
            })}
          </div>
          <div className="places-thumbnails" aria-label="Choose a featured destination">
            {pins.map(pin=>{
              const d=catalog.find(item=>item.id===pin.id)!;
              return <button key={d.id} type="button" className="place-thumb" aria-pressed={selected===d.id} onClick={()=>setSelected(d.id)}><img src={asset(d.image)} alt="" loading="lazy"/><span>{d.name}</span></button>;
            })}
          </div>
        </div>
        <article className="place-preview" aria-live="polite">
          <div className="place-preview-image" key={place.id}><img src={asset(place.image)} alt={place.name} loading="lazy"/></div>
          <div className="place-preview-copy">
            <p className="preview-location">{t(place.country)} · {t(place.region)}</p>
            <h3>{place.name}</h3>
            <p>{t(place.description)}</p>
            <button type="button" className="place-primary" onClick={()=>onPlan(place)}>{t("Plan a trip to")} {place.name} →</button>
            <button type="button" className="place-secondary" onClick={()=>onExplore(place.name)}>{t("Explore destination")}</button>
          </div>
        </article>
      </div>
      <a className="places-next" href="#discover">{t("Discover more destinations")} <span aria-hidden="true">↓</span></a>
    </div>
  </section>;
}
