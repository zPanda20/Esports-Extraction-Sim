import {TERMINAL_THEMES} from '../components/ThemeSelector';

export function uiTheme(index:number|undefined){
  const theme=TERMINAL_THEMES[index??3]??TERMINAL_THEMES[3];
  const luminance=(hex:string)=>{
    const channels=hex.slice(1).match(/../g)!.map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
  };
  const contrast=(a:string,b:string)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  const ink=contrast('#1C1A27',theme.accent)>contrast('#FFFFFF',theme.accent)?'#1C1A27':'#FFFFFF';
  return {theme,variables:{
    '--bg':theme.background,'--container':theme.container,'--panel':theme.container,'--surface':theme.container,
    '--text':theme.baseText,'--accent':theme.accent,'--accent-ink':ink,
    '--muted':`color-mix(in srgb, ${theme.baseText} 78%, ${theme.container})`,
    '--text-secondary':`color-mix(in srgb, ${theme.baseText} 85%, ${theme.container})`,
    '--border':`color-mix(in srgb, ${theme.baseText} 45%, ${theme.container})`,
    '--link':contrast(theme.accent,theme.container)>=4.5?theme.accent:theme.baseText,
    '--accent-rgb':theme.accent.slice(1).match(/../g)!.map(c=>parseInt(c,16)).join(','),
    'color-scheme':luminance(theme.container)>.35?'light':'dark',
  }};
}
