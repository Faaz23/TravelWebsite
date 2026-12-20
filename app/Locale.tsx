"use client";
import {createContext,useContext,useEffect,useState} from "react";
import type {ReactNode} from "react";
import de from "../lib/de.json";
type Locale="en"|"de";
type LocaleValue={locale:Locale;setLocale:(locale:Locale)=>void;t:(text:string)=>string};
const dictionary=de as Record<string,string>;
const Context=createContext<LocaleValue>({locale:"en",setLocale:()=>{},t:text=>text});
export function LocaleProvider({children}:{children:ReactNode}){
  const [locale,setValue]=useState<Locale>("en");
  useEffect(()=>{
    try{if(localStorage.getItem("travelite:locale")==="de")setValue("de");}catch{}
  },[]);
  function setLocale(locale:Locale){
    setValue(locale);
    try{localStorage.setItem("travelite:locale",locale);}catch{}
  }
  useEffect(()=>{document.documentElement.lang=locale;},[locale]);
  return <Context.Provider value={{locale,setLocale,t:text=>locale==="de"?(dictionary[text]??text):text}}>{children}</Context.Provider>;
}
export function useLocale(){return useContext(Context);}
export function LanguageSwitch(){
  const {locale,setLocale}=useLocale();
  return <div className="language-switch" role="group" aria-label="Language / Sprache">
    <button type="button" lang="en" aria-pressed={locale==="en"} onClick={()=>setLocale("en")}>EN</button>
    <button type="button" lang="de" aria-pressed={locale==="de"} onClick={()=>setLocale("de")}>DE</button>
  </div>;
}
