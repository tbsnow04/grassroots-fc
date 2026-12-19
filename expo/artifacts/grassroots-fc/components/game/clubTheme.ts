import type { Club } from '@/game/types';

export interface ClubTheme {
  primary:string; primaryDeep:string; accent:string; onPrimary:string; onAccent:string;
  background:string; card:string; text:string; muted:string; border:string;
  success:string; danger:string;
}

const fallback:ClubTheme={
  primary:'#1c2f5e',primaryDeep:'#142448',accent:'#e8a93a',onPrimary:'#ffffff',onAccent:'#1c2f5e',
  background:'#f8f7f3',card:'#ffffff',text:'#202943',muted:'#555c69',border:'#e8e6df',
  success:'#24784d',danger:'#b53d32',
};

function rgb(hex:string):[number,number,number]|null {
  const value=hex.trim().replace('#','');
  if(!/^[\da-f]{3}$|^[\da-f]{6}$/i.test(value))return null;
  const full=value.length===3?value.split('').map(c=>c+c).join(''):value;
  return [0,2,4].map(index=>parseInt(full.slice(index,index+2),16)) as [number,number,number];
}
function hex([r,g,b]:[number,number,number]) {
  return `#${[r,g,b].map(value=>Math.round(value).toString(16).padStart(2,'0')).join('')}`;
}
function luminance(value:string) {
  const channels=rgb(value);if(!channels)return 0;
  const linear=channels.map(c=>{const n=c/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});
  return .2126*linear[0]!+.7152*linear[1]!+.0722*linear[2]!;
}
function saturation(value:string) {
  const values=rgb(value);if(!values)return 0;
  const [maximum,minimum]=[Math.max(...values),Math.min(...values)];
  return maximum===0?0:(maximum-minimum)/maximum;
}
export function contrastRatio(a:string,b:string) {
  const [light,dark]=[luminance(a),luminance(b)].sort((x,y)=>y-x);
  return (light+.05)/(dark+.05);
}
function mix(color:string,target:string,amount:number) {
  const from=rgb(color)??[28,47,94],to=rgb(target)??[0,0,0];
  return hex(from.map((value,index)=>value+(to[index]!-value)*amount) as [number,number,number]);
}
function ensureContrast(color:string,against:string,minimum=4.5) {
  if(contrastRatio(color,against)>=minimum)return color;
  const toward=luminance(against)>.45?'#000000':'#ffffff';
  let result=color;
  for(let step=1;step<=25;step++) {
    const amount=step/25;
    result=mix(color,toward,amount);
    if(contrastRatio(result,against)>=minimum)return result;
  }
  return result;
}
function bestForeground(background:string) {
  const dark='#000000',light='#ffffff';
  return contrastRatio(dark,background)>=contrastRatio(light,background)?dark:light;
}

/** Uses the darkest real kit/badge colour as primary and the most distinct one as accent. */
export function clubTheme(club?:Club|null):ClubTheme {
  const identity=club?.identity;
  if(!identity)return fallback;
  const candidates=[identity.home.main,identity.home.second,identity.home.trim,
    identity.away.main,identity.away.second,identity.away.trim,
    identity.badge.field,identity.badge.second,identity.badge.metal]
    .filter((value,index,array):value is string=>typeof value==='string'&&!!rgb(value)&&array.indexOf(value)===index);
  if(!candidates.length)return fallback;
  const rawPrimary=[...candidates].sort((a,b)=>luminance(a)-luminance(b))[0]!;
  const primary=ensureContrast(rawPrimary,'#ffffff');
  const remaining=[...candidates].filter(value=>value.toLowerCase()!==rawPrimary.toLowerCase());
  const chromatic=remaining.filter(value=>saturation(value)>.18);
  const accentRaw=(chromatic.length?chromatic:remaining)
    .sort((a,b)=>Math.abs(luminance(b)-luminance(primary))-Math.abs(luminance(a)-luminance(primary)))[0]
    ?? identity.badge.metal;
  const accent=ensureContrast(accentRaw,primary);
  return {
    ...fallback,primary,primaryDeep:mix(primary,'#000000',.22),accent,
    onPrimary:bestForeground(primary),onAccent:bestForeground(accent),
  };
}
