// Server-only storage. SQLite is the no-setup local default; PostgreSQL is optional.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import pg from 'pg';
import {BookingError} from './booking.mjs';
const schema=`CREATE TABLE IF NOT EXISTS travelite_bookings (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, request_id TEXT NOT NULL,
  search_json TEXT NOT NULL, offer_json TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0),
  status TEXT NOT NULL CHECK(status IN ('pending','confirmed','cancelled')),
  payment_method TEXT NOT NULL CHECK(payment_method IN ('demo','stripe')),
  stripe_session_id TEXT UNIQUE, created_at TEXT NOT NULL,
  UNIQUE(owner,request_id)
);
CREATE TABLE IF NOT EXISTS travelite_accounts (
  id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS travelite_account_sessions (
  token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES travelite_accounts(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS travelite_account_sessions_expiry ON travelite_account_sessions(expires_at)
`;
export const ownerHash = token => createHash('sha256').update(token).digest('hex');
let connection;
async function connect(){
  if(process.env.DATABASE_URL||process.env.TRAVELITE_PG_HOST){
    const config=process.env.DATABASE_URL?{connectionString:process.env.DATABASE_URL}:{host:process.env.TRAVELITE_PG_HOST,database:process.env.TRAVELITE_PG_DATABASE||"travelite",user:process.env.TRAVELITE_PG_USER||"travelite",password:process.env.TRAVELITE_DB_PASSWORD};
    const pool=new pg.Pool({...config,max:5});
    await pool.query(schema);
    return {pool};
  }
  const path=process.env.TRAVELITE_DB_PATH || resolve('.travelite','bookings.sqlite');
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
  const sqlite=new DatabaseSync(path);
  sqlite.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  sqlite.exec(schema);
  return {sqlite};
}
async function db(){
  if(!connection)connection=connect().catch(e=>{connection=undefined;throw e;});
  return connection;
}
async function query(sql,params=[],read=false){
  const c=await db();
  if(c.pool){let index=0;const result=await c.pool.query(sql.replace(/\?/g,()=>'$'+(++index)),params);return read?result.rows:result.rowCount;}
  const statement=c.sqlite.prepare(sql);
  return read?statement.all(...params):Number(statement.run(...params).changes);
}
const first=async(sql,params)=> (await query(sql,params,true))[0];
const rowById=id=>first('SELECT * FROM travelite_bookings WHERE id=?',[id]);
export function publicBooking(row){
  return {id:row.id,search:JSON.parse(row.search_json),offer:JSON.parse(row.offer_json),amount:row.amount,status:row.status,paymentMethod:row.payment_method,createdAt:row.created_at};
}
export async function listBookings(owner){
  return (await query('SELECT * FROM travelite_bookings WHERE owner=? ORDER BY created_at DESC LIMIT 100',[owner],true)).map(publicBooking);
}
export async function getBooking(owner,id){
  const row=await first('SELECT * FROM travelite_bookings WHERE owner=? AND id=?',[owner,id]);
  if(!row)throw new BookingError('Booking not found.',404);
  return row;
}
export async function createBooking(owner,resolved){
  const {search,offer,paymentMethod,requestId}=resolved;
  const params=[randomUUID(),owner,requestId,JSON.stringify(search),JSON.stringify(offer),offer.amount,paymentMethod==='demo'?'confirmed':'pending',paymentMethod,new Date().toISOString()];
  await query('INSERT INTO travelite_bookings(id,owner,request_id,search_json,offer_json,amount,status,payment_method,created_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(owner,request_id) DO NOTHING',params);
  const row=await first('SELECT * FROM travelite_bookings WHERE owner=? AND request_id=?',[owner,requestId]);
  if(row.search_json!==params[3]||row.offer_json!==params[4]||row.payment_method!==paymentMethod)throw new BookingError('This request ID belongs to another selection.',409);
  return row;
}
export async function cancelDemo(owner,id){
  const row=await getBooking(owner,id);
  if(row.payment_method!=='demo')throw new BookingError('Only simulated payments support cancellation here.',409);
  await query("UPDATE travelite_bookings SET status='cancelled' WHERE owner=? AND id=? AND status='confirmed'",[owner,id]);
  return publicBooking(await getBooking(owner,id));
}
export async function attachStripeSession(id,sessionId){
  await query("UPDATE travelite_bookings SET stripe_session_id=? WHERE id=? AND payment_method='stripe' AND (stripe_session_id IS NULL OR stripe_session_id=?)",[sessionId,id,sessionId]);
  const row=await rowById(id);
  if(!row||row.stripe_session_id!==sessionId)throw new BookingError('Checkout session conflict.',409);
  return row;
}
// No client-supplied payment status, price or session id is trusted.
export async function confirmStripe(session){
  if(session.livemode!==false||session.mode!=='payment'||session.payment_status!=='paid'||session.currency!=='eur')return false;
  const id=session.metadata?.bookingId;
  if(typeof id!=='string'||session.client_reference_id!==id)return false;
  const row=await rowById(id);
  if(!row||row.payment_method!=='stripe'||row.amount!==session.amount_total||row.stripe_session_id!==session.id)return false;
  await query("UPDATE travelite_bookings SET status='confirmed' WHERE id=? AND status='pending' AND stripe_session_id=?",[id,session.id]);
  return (await rowById(id)).status==='confirmed';
}
export async function closeBookingDb(){
  if(!connection)return;
  const c=await connection;connection=undefined;
  if(c.pool)await c.pool.end();else c.sqlite.close();
}


// Account records share the booking database, never the guest cookie.
export async function insertAccount(username,displayName,passwordHash){
  const id=randomUUID();
  await query('INSERT INTO travelite_accounts(id,username,display_name,password_hash,created_at) VALUES(?,?,?,?,?) ON CONFLICT(username) DO NOTHING',[id,username,displayName,passwordHash,new Date().toISOString()]);
  return first('SELECT id,username,display_name FROM travelite_accounts WHERE id=?',[id]);
}
export async function findAccount(username){
  return first('SELECT id,username,display_name,password_hash FROM travelite_accounts WHERE username=?',[username]);
}
export async function updateAccount(id,displayName){
  await query('UPDATE travelite_accounts SET display_name=? WHERE id=?',[displayName,id]);
  return first('SELECT id,username,display_name FROM travelite_accounts WHERE id=?',[id]);
}
export async function insertAccountSession(tokenHash,accountId,expiresAt){
  await query('DELETE FROM travelite_account_sessions WHERE expires_at<=?',[new Date().toISOString()]);
  await query('INSERT INTO travelite_account_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)',[tokenHash,accountId,expiresAt]);
}
export async function findAccountSession(tokenHash,now){
  return first('SELECT a.id,a.username,a.display_name FROM travelite_account_sessions s JOIN travelite_accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?',[tokenHash,now]);
}
export async function deleteAccountSession(tokenHash){
  await query('DELETE FROM travelite_account_sessions WHERE token_hash=?',[tokenHash]);
}
