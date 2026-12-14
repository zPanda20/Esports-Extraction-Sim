import type {LeadershipStyle, PlayerState, TeamState} from '../types';
import {LEADERSHIP_STYLES, STYLE_DESCRIPTION, tacticalProfile} from '../v2/leadership';

export default function LeadershipPanel({team,players,onChange}:{team:TeamState;players:Record<string,PlayerState>;onChange?:(leaderId:string|undefined,style?:LeadershipStyle)=>void}) {
  const profile=tacticalProfile(team,players);
  const manual=team.roster.includes(team.iglId??'');
  return <section className="leadership-panel">
    <div className="section-label">IN-GAME LEADERSHIP</div>
    <div className="leadership-controls">
      <label>Squad captain<select aria-label="Squad captain" value={manual?team.iglId:''} disabled={!onChange} onChange={e=>onChange?.(e.target.value||undefined)}>
        <option value="">Automatic · strongest caller</option>
        {team.roster.map(id=><option key={id} value={id}>{players[id].name}</option>)}
      </select></label>
      <label>Calling style<select aria-label="Calling style" value={profile.style} disabled={!onChange} onChange={e=>onChange?.(profile.leaderId,e.target.value as LeadershipStyle)}>
        {LEADERSHIP_STYLES.map(style=><option key={style}>{style}</option>)}
      </select></label>
    </div>
    <p><strong>{profile.leaderName}</strong> · {STYLE_DESCRIPTION[profile.style]}</p>
    <div className="leadership-ratings"><span>Calling <b>{profile.calling}/100</b></span><span>Coordination <b>{Math.round(profile.coordination*100)}/100</b></span><span>Reassesses roughly every <b>{profile.decisionInterval}s</b></span></div>
    <small>Decision-making, teamwork, experience, and chemistry shape execution. A backup takes over if the caller goes down or leaves the field. Changes apply to future matches.</small>
  </section>;
}
