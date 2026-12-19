import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validateSearch,searchOffers,resolveOffer} from '../lib/booking.mjs';
import {ownerHash,createBooking,getBooking,listBookings,publicBooking,cancelDemo,attachStripeSession,confirmStripe,closeBookingDb} from '../lib/booking-db.mjs';
process.env.TRAVELITE_DB_PATH=':memory:';
delete process.env.TRAVELITE_PG_HOST;
if(process.env.TEST_DATABASE_URL)process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;else delete process.env.DATABASE_URL;
after(closeBookingDb);
const today='2030-01-01';
const flight={kind:'flight',from:'BER',to:'CDG',tripType:'round-trip',departure:'2030-02-01',returnDate:'2030-02-08',travelers:2,cabin:'economy'};
const hotel={kind:'hotel',city:'paris',checkIn:'2030-02-01',checkOut:'2030-02-06',guests:3,rooms:2};
const selection=(search=flight,paymentMethod='demo',offerId='sky',requestId=randomUUID())=>resolveOffer({search,paymentMethod,offerId,requestId,amount:1},today);
test('flight offer prices are integer cents, round-trip totals account for legs and passengers',()=>{
  const {offers}=searchOffers(flight,today);
  assert.equal(offers.length,4);assert.ok(offers.every(o=>o.amount===o.unit*4&&o.demo));
  assert.equal(searchOffers({...flight,tripType:'one-way'},today).offers[0].amount*2,offers[0].amount);
});
test('hotel total is nightly rate times rooms and nights',()=>{
  const o=searchOffers(hotel,today).offers[0];assert.equal(o.nights,5);assert.equal(o.amount,o.unit*5*2);
});
for(const [name,input] of [['same airport',{...flight,to:'BER'}],['invalid airport',{...flight,to:'ZZZ'}],['past departure',{...flight,departure:'2029-12-01'}],['return before departure',{...flight,returnDate:'2030-01-02'}],['invalid day',{...flight,departure:'2030-02-30'}],['fractional travelers',{...flight,travelers:1.5}],['unsupported cabin',{...flight,cabin:'first'}],['invalid city',{...hotel,city:'unknown'}],['same check-in/out',{...hotel,checkOut:hotel.checkIn}],['too many guests',{...hotel,guests:5}],['more than 30 nights',{...hotel,checkOut:'2030-04-01'}]])test('rejects '+name,()=>assert.throws(()=>validateSearch(input,today)));
test('server ignores client price and rejects forged offer and request IDs',()=>{
  assert.equal(selection().offer.amount,searchOffers(flight,today).offers[0].amount);
  assert.throws(()=>selection(flight,'demo','fake'));
  assert.throws(()=>selection(flight,'demo','sky','not-an-id'));
});
test('booking persistence is scoped to hashed guest session; retry is idempotent and cancellation is safe',async()=>{
  const owner=ownerHash(randomUUID()),other=ownerHash(randomUUID()),input=selection();
  const first=await createBooking(owner,input),again=await createBooking(owner,input);
  assert.equal(first.id,again.id);assert.equal(first.status,'confirmed');assert.equal(first.amount,input.offer.amount);
  assert.equal((await listBookings(owner)).length,1);assert.deepEqual(await listBookings(other),[]);
  assert.equal(publicBooking(first).owner,undefined);
  await assert.rejects(getBooking(other,first.id),{status:404});
  await assert.rejects(cancelDemo(other,first.id),{status:404});
  await assert.rejects(createBooking(owner,selection(flight,'demo','blue',input.requestId)),{status:409});
  assert.equal((await cancelDemo(owner,first.id)).status,'cancelled');
  assert.equal((await cancelDemo(owner,first.id)).status,'cancelled');
});
test('Stripe state transitions only accept the bound paid test session and exact price',async()=>{
  const owner=ownerHash(randomUUID()),row=await createBooking(owner,selection(flight,'stripe'));
  const checkout={id:'cs_test_'+randomUUID(),mode:'payment',livemode:false,payment_status:'paid',currency:'eur',amount_total:row.amount,metadata:{bookingId:row.id},client_reference_id:row.id};
  assert.equal(row.status,'pending');
  assert.equal(await confirmStripe(checkout),false);
  await attachStripeSession(row.id,checkout.id);
  for(const fake of [{...checkout,livemode:true},{...checkout,amount_total:1},{...checkout,payment_status:'unpaid'},{...checkout,id:'wrong'},{...checkout,currency:'usd'},{...checkout,client_reference_id:'wrong'}])assert.equal(await confirmStripe(fake),false);
  assert.equal(await confirmStripe(checkout),true);
  assert.equal(await confirmStripe(checkout),true);
  assert.equal((await getBooking(owner,row.id)).status,'confirmed');
  await assert.rejects(cancelDemo(owner,row.id),{status:409});
});

test('reservation survives a database connection restart',async()=>{
  await closeBookingDb();
  const temp=mkdtempSync(join(tmpdir(),'travelite-db-test-'));
  if(!process.env.TEST_DATABASE_URL)process.env.TRAVELITE_DB_PATH=join(temp,'test.sqlite');
  const owner=ownerHash(randomUUID());
  try{
    const row=await createBooking(owner,selection(hotel,'demo','atlas'));
    await closeBookingDb();
    assert.equal((await getBooking(owner,row.id)).status,'confirmed');
  }finally{await closeBookingDb();rmSync(temp,{recursive:true,force:true});}
});
