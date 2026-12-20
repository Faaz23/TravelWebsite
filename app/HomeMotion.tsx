"use client";
import {useEffect} from "react";

const revealSelector = ".places-heading, .heritage-map, .places-thumbnails, .place-preview, .section-heading, .destination-card, .guide-grid a, .trip-row";
const clamp = (n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));

function usesNativeScroll(target:EventTarget|null, delta:number){
  if(!(target instanceof Element))return false;
  if(target.closest("input,select,textarea,[contenteditable=true]"))return true;
  for(let el:Element|null=target;el&&el!==document.body;el=el.parentElement){
    if(/auto|scroll/.test(getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight+1){
      if(delta>0&&el.scrollTop+el.clientHeight<el.scrollHeight-1)return true;
      if(delta<0&&el.scrollTop>0)return true;
    }
  }
  return false;
}

/** Homepage-only motion; no dependency, and all content remains readable without JS. */
export default function HomeMotion(){
  useEffect(()=>{
    const main=document.querySelector("main.travel-home");
    if(!main)return;
    const hero=main.querySelector<HTMLElement>(".hero");
    const header=document.querySelector<HTMLElement>(".home-header");
    // Match the opening section to the real sticky-header height, even when the nav wraps.
    const root=document.documentElement;
    const measureHeader=()=>{
      if(header)root.style.setProperty("--home-header-height",header.getBoundingClientRect().height+"px");
    };
    measureHeader();
    const headerObserver=typeof ResizeObserver!=="undefined"&&header?new ResizeObserver(measureHeader):undefined;
    if(header)headerObserver?.observe(header);
    window.addEventListener("resize",measureHeader,{passive:true});
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer=window.matchMedia("(hover: hover) and (pointer: fine)");
    const observed=new WeakSet<Element>();
    let observer:IntersectionObserver|undefined;
    let observerMutations:MutationObserver|undefined;
    let frame=0,parallaxFrame=0,target=0,position=0,lastPosition=0,previousTime=0;
    function cancel(){
      cancelAnimationFrame(frame);frame=0;previousTime=0;
    }
    function parallax(){
      parallaxFrame=0;
      if(hero)hero.style.setProperty("--hero-shift",reduced.matches?"0px":Math.min(76,window.scrollY*.19)+"px");
    }
    function onScroll(){
      if(frame&&Math.abs(window.scrollY-lastPosition)>3)cancel();
      if(!parallaxFrame)parallaxFrame=requestAnimationFrame(parallax);
    }
    function tick(now:number){
      if(reduced.matches){cancel();return;}
      const elapsed=previousTime?Math.min(48,now-previousTime):16.7;
      previousTime=now;
      const limit=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
      target=clamp(target,0,limit);
      position+=(target-position)*(1-Math.exp(-elapsed/100));
      const finished=Math.abs(target-position)<.75;
      if(finished)position=target;
      window.scrollTo({top:position,behavior:"instant"});
      lastPosition=window.scrollY;
      if(finished){frame=0;previousTime=0;}else frame=requestAnimationFrame(tick);
    }
    function wheel(event:WheelEvent){
      const mode=event.deltaMode;
      // Preserve touch/trackpad momentum, zoom, horizontal gestures and nested scroll areas.
      if(reduced.matches||!finePointer.matches||event.ctrlKey||event.metaKey||event.shiftKey||!event.cancelable||Math.abs(event.deltaX)>Math.abs(event.deltaY)||mode===2||(mode===0&&(Math.abs(event.deltaY)<48||!Number.isInteger(event.deltaY)))||usesNativeScroll(event.target,event.deltaY)){
        cancel();return;
      }
      const limit=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
      const delta=mode===1?event.deltaY*36:event.deltaY;
      if(!delta||limit===0)return;
      if(!frame){position=window.scrollY;target=position;lastPosition=position;}
      target=clamp(target+delta,0,limit);
      event.preventDefault();
      if(!frame)frame=requestAnimationFrame(tick);
    }
    function register(){
      if(!observer)return;
      main!.querySelectorAll<HTMLElement>(revealSelector).forEach(el=>{
        if(observed.has(el))return;
        observed.add(el);
        // Already visible content should never disappear during hydration/filtering.
        if(el.getBoundingClientRect().top<window.innerHeight*.88){el.dataset.motion="revealed";return;}
        el.dataset.motion="waiting";
        observer!.observe(el);
      });
    }
    function revealOnFocus(event:FocusEvent){
      if(!(event.target instanceof Element))return;
      const el=event.target.closest<HTMLElement>('[data-motion="waiting"]');
      if(el){el.dataset.motion="revealed";observer?.unobserve(el);}
    }
    function configure(){
      cancel();
      observer?.disconnect();observerMutations?.disconnect();
      if(reduced.matches){
        main!.querySelectorAll<HTMLElement>("[data-motion]").forEach(el=>{el.dataset.motion="revealed";});
      }else if("IntersectionObserver" in window){
        observer=new IntersectionObserver(entries=>{
          for(const entry of entries){
            if(!entry.isIntersecting)continue;
            (entry.target as HTMLElement).dataset.motion="revealed";
            observer?.unobserve(entry.target);
          }
        },{rootMargin:"0px 0px -7% 0px",threshold:0.06});
        register();
        observerMutations=new MutationObserver(register);
        observerMutations.observe(main!,{childList:true,subtree:true});
      }
      parallax();
    }
    configure();
    reduced.addEventListener("change",configure);
    window.addEventListener("wheel",wheel,{passive:false});
    window.addEventListener("scroll",onScroll,{passive:true});
    window.addEventListener("keydown",cancel);
    window.addEventListener("pointerdown",cancel,{passive:true});
    window.addEventListener("touchstart",cancel,{passive:true});
    main.addEventListener("focusin",revealOnFocus as EventListener);
    return ()=>{
      cancel();cancelAnimationFrame(parallaxFrame);
      observer?.disconnect();observerMutations?.disconnect();
      reduced.removeEventListener("change",configure);
      window.removeEventListener("wheel",wheel);
      window.removeEventListener("scroll",onScroll);
      window.removeEventListener("keydown",cancel);
      window.removeEventListener("pointerdown",cancel);
      window.removeEventListener("touchstart",cancel);
      main.removeEventListener("focusin",revealOnFocus as EventListener);
      main.querySelectorAll<HTMLElement>("[data-motion]").forEach(el=>delete el.dataset.motion);
      hero?.style.removeProperty("--hero-shift");
      headerObserver?.disconnect();
      window.removeEventListener("resize",measureHeader);
      root.style.removeProperty("--home-header-height");
    };
  },[]);
  return null;
}
