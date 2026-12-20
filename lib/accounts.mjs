import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {BookingError} from './booking.mjs';
import {ownerHash,insertAccount,findAccount,updateAccount,insertAccountSession,findAccountSession,deleteAccountSession} from './booking-db.mjs';
const derive=promisify(scrypt);
const settings={N:32768,r:8,p:3,maxmem:64*1024*1024};
const lifetime=7*24*60*60*1000;
const dummySalt='00000000000000000000000000000000';
let inflight=0;
let windowStart=0,attempts=0;
const perAccount=new Map();
export const normalizeUsername=value=>{
  if(typeof value!=='string'||!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(value.trim().toLowerCase()))throw new BookingError('Use a username of 3–30 letters, numbers, underscores or hyphens.');
  return value.trim().toLowerCase();
};
function passwordValue(value){
  if(typeof value!=='string'||value.length<12||Buffer.byteLength(value,'utf8')>128)throw new BookingError('Use a password of at least 12 characters and at most 128 bytes.');
  return value;
}
function nameValue(value){
  if(typeof value!=='string'||!value.trim()||value.trim().length>60||/[\u0000-\u001f\u007f]/.test(value))throw new BookingError('Enter a display name of 1–60 characters.');
  return value.trim();
}
function publicAccount(row){return {username:row.username,displayName:row.display_name};}
export const accountOwner=id=>ownerHash('account:'+id);
async function limited(username,work){
  const now=Date.now();
  if(now-windowStart>=60000){windowStart=now;attempts=0;perAccount.clear();}
  const n=perAccount.get(username)||0;
  if(inflight>=3||attempts>=30||n>=6)throw new BookingError('Too many account requests. Try again in a minute.',429);
  attempts++;perAccount.set(username,n+1);inflight++;
  try{return await work();}finally{inflight--;}
}
async function hashPassword(password,salt=randomBytes(16).toString('hex')){
  const result=await derive(password,Buffer.from(salt,'hex'),64,settings);
  return 'scrypt$'+salt+'$'+result.toString('hex');
}
async function verifyPassword(password,encoded){
  const valid=typeof encoded==='string'&&/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(encoded);
  const [,salt,hash]=valid?encoded.split('$'):['scrypt',dummySalt,'0'.repeat(128)];
  const computed=await derive(password,Buffer.from(salt,'hex'),64,settings);
  return timingSafeEqual(computed,Buffer.from(hash,'hex'))&&valid;
}
async function issue(row){
  const token=randomBytes(32).toString('hex');
  await insertAccountSession(ownerHash(token),row.id,new Date(Date.now()+lifetime).toISOString());
  return {token,account:publicAccount(row)};
}
export async function registerAccount(input){
  const username=normalizeUsername(input?.username),password=passwordValue(input?.password),name=nameValue(input?.displayName??username);
  return limited(username,async()=>{
    const row=await insertAccount(username,name,await hashPassword(password));
    if(!row)throw new BookingError('Unable to register this username. Choose another or sign in.',409);
    return issue(row);
  });
}
export async function loginAccount(input){
  const username=normalizeUsername(input?.username),password=passwordValue(input?.password);
  return limited(username,async()=>{
    const row=await findAccount(username);
    if(!await verifyPassword(password,row?.password_hash)||!row)throw new BookingError('Invalid username or password.',401);
    return issue(row);
  });
}
export async function readAccountSession(token){
  if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))return null;
  const row=await findAccountSession(ownerHash(token),new Date().toISOString());
  return row?{id:row.id,owner:accountOwner(row.id),account:publicAccount(row)}:null;
}
export async function revokeAccountSession(token){
  if(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token))await deleteAccountSession(ownerHash(token));
}
export async function editAccount(session,displayName){
  if(!session)throw new BookingError('Sign in first.',401);
  const row=await updateAccount(session.id,nameValue(displayName));
  if(!row)throw new BookingError('Account not found.',404);
  return publicAccount(row);
}
