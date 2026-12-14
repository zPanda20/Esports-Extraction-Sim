import {contrast} from '../data/teamColors';
import {useEffect, useState} from 'react';
import {loadRoleIcons, roleMaskUrl} from '../data/roleIcons';

export default function RoleIcon({role, color = 'currentColor', size = 22}: {role: string; color?: string; size?: number}) {
  const [ready, setReady] = useState(() => !!roleMaskUrl(role));
  useEffect(() => {let active = true; loadRoleIcons().then(() => {if (active) setReady(true);}); return () => {active = false;};}, []);
  const url = ready ? roleMaskUrl(role) : undefined;
  return <span className="role-icon" role="img" aria-label={`${role} role`} title={role} style={{width:size, height:size, color, backgroundColor:color.startsWith('#') && contrast(color,'#141d1b')<3?'#e6edeb':undefined, borderRadius:3}}>
    {url ? <span aria-hidden="true" style={{display:'block', width:'100%', height:'100%', backgroundColor:color, maskImage:`url("${url}")`, WebkitMaskImage:`url("${url}")`, maskSize:'contain', WebkitMaskSize:'contain', maskRepeat:'no-repeat', WebkitMaskRepeat:'no-repeat'}}/> : <span aria-hidden="true">{role.slice(0, 2).toUpperCase() || '?'}</span>}
  </span>;
}
