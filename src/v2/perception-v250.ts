import type {PlayerState} from '../types';
import {hash,type Agent,type Point} from './model';
import {clamp,distance} from './map';

export const HALF_FOV=Math.PI*55/180;
export const visionRange=(u:Pick<Agent,'role'>)=>u.role==='Recon'?275:225;
export const hearingRange=(_u:Pick<Agent,'role'>)=>55;
export const awarenessRating=(p:PlayerState)=>Math.round(clamp(p.awareness??p.decision_making*.7+p.teamwork*.3+(hash(p.id+':awareness')%17)-8,0,100));
export const scanInterval=(awareness:number)=>7.5-clamp(awareness,0,100)*.055;
export const angleDifference=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function facePoint(u:Agent,p:Point,step=.5){
  const angle=Math.atan2(p.y-u.y,p.x-u.x);
  u.facing=(u.facing??0)+clamp(angleDifference(angle,u.facing??0),-Math.PI*step,Math.PI*step);
}
export function updateLook(u:Agent,now:number,step=.5){
  const next=u.path[0]??u.destination;
  if(next&&distance(u,next)>10)u.heading=Math.atan2(next.y-u.y,next.x-u.x);
  u.heading??=u.facing??0;
  u.nextLookAt??=now+scanInterval(u.awareness??u.decision);
  if(now>=u.nextLookAt&&now-(u.lastShotAt??-100)>1.5){
    u.scanIndex=(u.scanIndex??0)+1;u.scanUntil=now+1;
    u.nextLookAt=now+scanInterval(u.awareness??u.decision);
  }
  const offset=now<(u.scanUntil??0)?[0,Math.PI/2,-Math.PI/2,Math.PI][(u.scanIndex??0)%4]:0;
  const target=u.heading+offset;
  u.facing=(u.facing??u.heading)+clamp(angleDifference(target,u.facing??u.heading),-Math.PI*step,Math.PI*step);
}
export function inView(u:Agent,target:Point,visible:(a:Point,b:Point)=>boolean){
  return distance(u,target)<=visionRange(u)&&Math.abs(angleDifference(Math.atan2(target.y-u.y,target.x-u.x),u.facing??0))<=HALF_FOV&&visible(u,target);
}
export function perceive(u:Agent,target:Point&Partial<Pick<Agent,'lastMovedAt'|'lastShotAt'|'status'>>,visible:(a:Point,b:Point)=>boolean,now=0):'heard'|'seen'|undefined{
  const active=target.status===undefined||target.status==='active';
  const gunfire=active&&now-(target.lastShotAt??-100) <= .5&&now>=(target.lastShotAt??-100);
  const footsteps=active&&now-(target.lastMovedAt??-100) <= .5&&now>=(target.lastMovedAt??-100);
  if(gunfire&&distance(u,target)<=visionRange(u)||footsteps&&distance(u,target)<=hearingRange(u))return 'heard';
  return inView(u,target,visible)?'seen':undefined;
}
