import palettes from '../../assets/team-colors.json';
import academyAliases from '../../assets/team-color-aliases.json';

export type TeamColors=[string,string,string];
const key=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const colors:Record<string,TeamColors>=Object.fromEntries(Object.entries(palettes).map(([name,value])=>[key(name),value as TeamColors]));
for(const [name,parent] of Object.entries(academyAliases))colors[key(name)]=colors[key(parent)];
export function getTeamColors(name:string):TeamColors {
  if(colors[key(name)])return colors[key(name)];
  // Independent juniors without supplied crests retain a stable provisional identity.
  let hash=0;for(const ch of key(name))hash=(hash*31+ch.charCodeAt(0))>>>0;
  const provisional=['#459DE8','#E74B63','#40BD88','#E4B447','#B978E4','#38BDD1','#E77DB1'];
  return [provisional[hash%provisional.length],'#F3F5F7',provisional[(hash+3)%provisional.length]];
}
const linear=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
function rgb(hex:string){return [1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255));}
function luminance(hex:string){const [r,g,b]=rgb(hex);return .2126*r+.7152*g+.0722*b;}
export function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function inkForColor(hex:string){return contrast(hex,'#FFFFFF')>contrast(hex,'#102029')?'#FFFFFF':'#102029';}
function lab(hex:string){const [r,g,b]=rgb(hex),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];}
export function colorDistance(a:string,b:string){const x=lab(a),y=lab(b);return Math.hypot(...x.map((n,i)=>n-y[i]));}
export interface MatchColor {color:string;variant:number;squadNumber:number;similar:boolean;}
export function assignMatchColors(teams:{id:string;name:string}[]):Record<string,MatchColor>{
  const sorted=[...teams].sort((a,b)=>a.id.localeCompare(b.id));
  const options=sorted.map(t=>getTeamColors(t.name));
  const labs=options.map(p=>p.map(lab));
  const distance=(i:number,a:number,j:number,b:number)=>Math.hypot(...labs[i][a].map((v,k)=>v-labs[j][b][k]));
  const visibility=options.map(p=>p.map(c=>Math.min(contrast(c,'#142129'),contrast(c,'#293941'))));
  const chosen=options.map((_,i)=>{const first=visibility[i].findIndex(v=>v>=3);return first<0?visibility[i].indexOf(Math.max(...visibility[i])):first;});
  const score=(i:number,c:number)=>(visibility[i][c]<3&&visibility[i].some(v=>v>=3))?Infinity:c*1.3+Math.max(0,3-visibility[i][c])*100+chosen.reduce((sum,b,j)=>sum+(i===j?0:Math.max(0,.15-distance(i,c,j,b))**2*4000),0);
  // Minimize perceptual clashes while preferring primary, then secondary, then third.
  // Fixed ordering and tie handling keep replay colors independent of standings or input order.
  for(let pass=0;pass<8;pass++){let changed=false;for(let i=0;i<chosen.length;i++){let best=chosen[i],cost=score(i,best);for(let c=0;c<3;c++){const next=score(i,c);if(next<cost-1e-8){best=c;cost=next;}}if(best!==chosen[i]){chosen[i]=best;changed=true;}}if(!changed)break;}
  return Object.fromEntries(sorted.map((t,i)=>[t.id,{color:options[i][chosen[i]],variant:chosen[i],squadNumber:i+1,similar:chosen.some((c,j)=>j!==i&&distance(i,chosen[i],j,c)<.1)}]));
}
