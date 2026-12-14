import {getTeamColors} from '../data/teamColors';
export default function TeamColors({teamName}:{teamName:string}){
  return <div className="team-palette" aria-label={`${teamName} team colors`}>{getTeamColors(teamName).map((color,i)=><span key={i} title={`${['Primary','Secondary','Third'][i]}: ${color}`}><i style={{background:color}}/>{['Primary','Secondary','Third'][i]}</span>)}</div>;
}
