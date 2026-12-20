import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,quoteTrip,validateTrip,makeItinerary} from '../lib/planner.mjs';
const date='2030-01-01';
const trip={origin:' Berlin ',destinationId:'paris',departure:'2030-02-01',days:5,travelers:2};
test('catalog has unique IDs and suitable activity data',()=>{assert.equal(new Set(catalog.map(d=>d.id)).size,catalog.length);assert.ok(catalog.every(d=>d.daily>0 && d.flight>0 && d.activities.length));});
test('quote is a deterministic per-person estimate',()=>{const q=quoteTrip(trip,date);assert.equal(q.transport,370);assert.equal(q.stay,1050);assert.equal(q.total,1420);assert.equal(q.trip.origin,'Berlin');assert.equal(q.estimated,true);});
test('itinerary has an activity for each day',()=>assert.deepEqual(makeItinerary(catalog[0],4).map(x=>x.day),[1,2,3,4]));
for(const [name,overrides] of [['unknown destination',{destinationId:'unknown'}],['empty origin',{origin:' '}],['past date',{departure:'2029-12-31'}],['invalid date',{departure:'2030-02-30'}],['fractional travelers',{travelers:1.5}],['zero travelers',{travelers:0}],['too many travelers',{travelers:10}],['zero days',{days:0}],['too many days',{days:31}],['string days',{days:'5'}]])test('rejects '+name,()=>assert.throws(()=>validateTrip({...trip,...overrides},date)));

test('worldwide city quote uses the documented generic budget',()=>{
  const q=quoteTrip({...trip,destinationId:'geo-3067696',customCity:{id:3067696,name:'Prague',country:'Czechia'}},date);
  assert.equal(q.destination.name,'Prague');
  assert.equal(q.total,1500);
  assert.equal(q.estimated,true);
  assert.equal(q.destination.region,'Worldwide');
});
test('rejects mismatched worldwide city IDs and invalid metadata',()=>{
  for(const customCity of [{id:2,name:'Prague',country:'Czechia'},{id:1,name:'',country:'Czechia'},{id:1,name:'Prague',country:null}]){
    assert.throws(()=>quoteTrip({...trip,destinationId:'geo-1',customCity},date));
  }
});
