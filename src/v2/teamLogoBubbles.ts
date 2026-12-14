import {getTeamLogo, getTeamLogoBackground} from '../data/teamLogos';

const images = new Map<string, HTMLCanvasElement>();
const pending = new Map<string, Promise<void>>();

export function loadTeamLogoBubbles(names: string[]): Promise<void> {
  return Promise.all(names.map(name => {
    const src = getTeamLogo(name);
    if (!src) return Promise.resolve();
    let loading = pending.get(src);
    if (!loading) {
      loading = (async () => {
        const image = new Image();
        image.src = src;
        await image.decode();
        // Cache a small sprite instead of resizing a full-resolution crest each frame.
        const sprite = document.createElement('canvas');
        const ratio = 96 / Math.max(image.naturalWidth, image.naturalHeight);
        sprite.width = Math.max(1, Math.round(image.naturalWidth * ratio));
        sprite.height = Math.max(1, Math.round(image.naturalHeight * ratio));
        const ctx = sprite.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, sprite.width, sprite.height);
        images.set(src, sprite);
      })().catch(() => { /* Missing/unsupported logos retain an initials badge. */ });
      pending.set(src, loading);
    }
    return loading;
  })).then(() => undefined);
}

export function drawTeamLogoBubble(ctx: CanvasRenderingContext2D, team: {name: string; abbreviation?: string}, color: string, x: number, y: number, radius: number, scale: number) {
  const sprite = images.get(getTeamLogo(team.name));
  const light = !!sprite && !!getTeamLogoBackground(team.name);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = light ? '#f4f4ef' : '#0b151d'; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1.5 / scale; ctx.stroke();
  ctx.clip();
  if (sprite) {
    const fit = radius * 1.45 / Math.max(sprite.width, sprite.height);
    const w = sprite.width * fit, h = sprite.height * fit;
    ctx.drawImage(sprite, x - w / 2, y - h / 2, w, h);
  } else {
    const initials = team.abbreviation || team.name.split(/\s+/).map(word => word[0]).join('');
    ctx.fillStyle = '#f1f5f4'; ctx.font = `bold ${7 / scale}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(initials.slice(0, 3).toUpperCase(), x, y, radius * 1.6);
  }
  ctx.restore();
}
