import type {LiveResult,ProviderMode} from './live-travel.mjs';
export function providerMode(env?:Record<string,string|undefined>):ProviderMode;
export function searchTravel(input:unknown,options?:{env?:Record<string,string|undefined>;fetcher?:typeof fetch;today?:string}):Promise<LiveResult>;
