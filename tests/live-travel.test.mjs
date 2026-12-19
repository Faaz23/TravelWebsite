import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateLiveSearch,externalSearchLinks} from '../lib/live-travel.mjs';
import {providerMode,searchTravel} from '../lib/duffel-search.mjs';
const today='2030-01-01';
const flight={kind:'flight',from:'ber',to:'CDG',tripType:'round-trip',departure:'2030-02-01',returnDate:'2030-02-04',travelers:2,cabin:'economy'};
const hotel={kind:'hotel',city:'paris',checkIn:'2030-02-01',checkOut:'2030-02-06',guests:2,rooms:1};
const fakeToken=mode=>['duffel',mode,'fixture_only'].join('_');
const testEnv={DUFFEL_ACCESS_TOKEN:fakeToken('test')};
const liveEnv={DUFFEL_ACCESS_TOKEN:fakeToken('live'),DUFFEL_ENABLE_LIVE_SEARCH:'true'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
const seg={origin:{iata_code:'BER'},destination:{iata_code:'CDG'},departing_at:'2030-02-01T10:00:00',arriving_at:'2030-02-01T12:00:00',marketing_carrier:{name:'Example Airways',iata_code:'ZZ'},marketing_carrier_flight_number:'123'};
const offer={id:'off_fixture',live_mode:false,total_amount:'349.20',total_currency:'GBP',owner:{name:'Example Airways'},expires_at:'2030-02-01T09:00:00Z',slices:[{duration:'PT2H',segments:[seg]},{duration:'PT2H',segments:[{...seg,origin:{iata_code:'CDG'},destination:{iata_code:'BER'}}]}],client_key:'DO_NOT_RETURN'};
test('mode is explicit and live access is locked until enabled',()=>{
  assert.equal(providerMode({}),'external');assert.equal(providerMode(testEnv),'sandbox');assert.equal(providerMode({DUFFEL_ACCESS_TOKEN:fakeToken('live')}),'locked');assert.equal(providerMode(liveEnv),'live');
});
test('no token and locked live token generate external links without provider calls',async()=>{
  for(const env of [{},{DUFFEL_ACCESS_TOKEN:fakeToken('live')}]){
    const value=await searchTravel(flight,{env,today,fetcher:()=>assert.fail('provider called')});
    assert.equal(value.offers.length,0);assert.equal(new URL(value.links[0].url).hostname,'www.skyscanner.net');assert.match(value.links[0].url,/ber\/cdg\/300201\/300204/);
    assert.equal(new URL(value.links[0].url).searchParams.get('adultsv2'),'2');
  }
});
test('hotel external link preserves city, dates, guests and rooms',()=>{
  const url=new URL(externalSearchLinks(validateLiveSearch(hotel,today))[0].url);
  assert.equal(url.hostname,'www.booking.com');assert.equal(url.searchParams.get('ss'),'Paris, France');assert.equal(url.searchParams.get('checkin'),hotel.checkIn);assert.equal(url.searchParams.get('checkout'),hotel.checkOut);assert.equal(url.searchParams.get('group_adults'),'2');
});
for(const [name,input] of [['same airport',{...flight,to:'BER'}],['invalid airport',{...flight,from:'https://example.invalid'}],['past date',{...flight,departure:'2029-01-01'}],['invalid day',{...flight,departure:'2030-02-30'}],['return before departure',{...flight,returnDate:'2030-01-02'}],['fractional adults',{...flight,travelers:1.5}],['unknown city',{...hotel,city:'unknown'}],['invalid checkout',{...hotel,checkOut:hotel.checkIn}],['room occupancy',{...hotel,guests:3}]])test('live validation rejects '+name,()=>assert.throws(()=>validateLiveSearch(input,today)));
test('flight fetch uses documented Duffel endpoints and preserves provider currency and timestamps',async()=>{
  const calls=[];
  const fetcher=async(url,init)=>{calls.push({url,init});return calls.length===1?json({data:{id:'orq_fixture',live_mode:false,client_key:'DO_NOT_RETURN'}}):json({data:[offer,{...offer,id:'off_bad',total_amount:'invalid'}],meta:{after:'cursor'}})};
  const result=await searchTravel(flight,{env:testEnv,today,fetcher});
  assert.equal(result.mode,'sandbox');assert.equal(result.offers.length,1);assert.equal(result.offers[0].currency,'GBP');assert.equal(result.offers[0].amount,'349.20');assert.equal(result.offers[0].slices[0].departure,seg.departing_at);
  assert.equal(result.truncated,true);assert.ok(!JSON.stringify(result).includes('DO_NOT_RETURN'));
  assert.equal(calls.length,2);assert.equal(calls[0].init.headers['Duffel-Version'],'v2');assert.equal(calls[0].init.headers.Authorization,'Bearer '+testEnv.DUFFEL_ACCESS_TOKEN);assert.equal(calls[0].init.redirect,'error');
  const body=JSON.parse(calls[0].init.body).data;
  assert.equal(body.slices.length,2);assert.equal(body.slices[1].origin,'CDG');assert.equal(body.passengers.length,2);assert.equal(new URL(calls[1].url).searchParams.get('offer_request_id'),'orq_fixture');
});
test('live search does not label sandbox offer requests as live',async()=>{
  await assert.rejects(searchTravel(flight,{env:liveEnv,today,fetcher:async()=>json({data:{id:'orq_fixture',live_mode:false}})}),{status:502});
});
test('live flight mode only emits matching live offers',async()=>{
  let n=0;
  const result=await searchTravel(flight,{env:liveEnv,today,fetcher:async()=>++n===1?json({data:{id:'orq_fixture',live_mode:true}}):json({data:[offer,{...offer,id:'off_live',live_mode:true}]})});
  assert.equal(result.mode,'live');assert.deepEqual(result.offers.map(x=>x.id),['off_live']);
});
test('hotel search passes real selected location and normalizes provider results',async()=>{
  let request;
  const result=await searchTravel(hotel,{env:testEnv,today,fetcher:async(url,init)=>{
    request={url,body:JSON.parse(init.body).data};
    return json({data:{results:[{id:'srr_fixture',cheapest_rate_total_amount:'899.00',cheapest_rate_currency:'EUR',cheapest_rate_due_at_accommodation_amount:'25.00',cheapest_rate_due_at_accommodation_currency:'EUR',accommodation:{name:'Provider test hotel',rating:4,review_score:8.8,review_count:100,location:{address:{line_one:'Test address',city_name:'Paris',country_code:'FR'}},photos:[{url:'https://assets.duffel.com/img/stays/image.jpg'}]}}]}});
  }});
  assert.equal(request.url,'https://api.duffel.com/stays/search');assert.equal(request.body.location.geographic_coordinates.latitude,48.8566);assert.equal(request.body.guests.length,2);assert.equal(result.offers[0].reviewScore,8.8);assert.equal(result.offers[0].dueAtProperty,'25.00');assert.equal(result.mode,'sandbox');
});
test('provider errors are explicit, not relabeled demo results, and never leak tokens or upstream errors',async()=>{
  for(const status of [401,403,429,422,503]){
    await assert.rejects(searchTravel(flight,{env:testEnv,today,fetcher:async()=>json({error:'secret raw data '+testEnv.DUFFEL_ACCESS_TOKEN},status)}),e=>!e.message.includes(testEnv.DUFFEL_ACCESS_TOKEN)&&!e.message.includes('secret raw data'));
  }
  await assert.rejects(searchTravel(flight,{env:testEnv,today,fetcher:async()=>{throw Error(testEnv.DUFFEL_ACCESS_TOKEN)}}),e=>!e.message.includes(testEnv.DUFFEL_ACCESS_TOKEN));
});
