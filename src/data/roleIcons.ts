import assault from '../../assets/role-icons/assault.png?url&inline';
import recon from '../../assets/role-icons/recon.png?url&inline';
import assassin from '../../assets/role-icons/assassin.png?url&inline';
import bandage from '../../assets/role-icons/bandage.png?url&inline';
import glitch from '../../assets/role-icons/glitch.png?url&inline';
import sentinel from '../../assets/role-icons/sentinel.png?url&inline';

export const ROLE_NAMES = ['Assault', 'Recon', 'Assassin', 'Bandage', 'Glitch', 'Sentinel'] as const;
export type IconRole = typeof ROLE_NAMES[number];
const sources: Record<IconRole, string> = {Assault: assault, Recon: recon, Assassin: assassin, Bandage: bandage, Glitch: glitch, Sentinel: sentinel};
const masks = new Map<string, HTMLCanvasElement>();
const urls = new Map<string, string>();
const sprites = new Map<string, HTMLCanvasElement>();
let loading: Promise<void> | undefined;

// Preserve the supplied silhouettes. Bandage alone has an opaque checkerboard;
// the other five use alpha, including faint export noise in transparent areas.
export function iconOpacity(role: string, r: number, g: number, b: number, a: number): number {
  return role === 'Bandage'
    ? Math.round(Math.max(0, Math.min(1, (220 - (r + g + b) / 3) / 180)) * a)
    : Math.round(Math.max(0, Math.min(1, (a - 24) / 207)) * 255);
}

async function prepare(role: IconRole): Promise<void> {
  const image = new Image();
  image.src = sources[role];
  await image.decode();
  const source = document.createElement('canvas');
  source.width = image.naturalWidth; source.height = image.naturalHeight;
  const ctx = source.getContext('2d', {willReadFrequently: true})!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, source.width, source.height);
  let left = source.width, top = source.height, right = -1, bottom = -1;
  for (let i = 0; i < pixels.data.length; i += 4) {
    const d = pixels.data;
    const alpha = iconOpacity(role, d[i], d[i + 1], d[i + 2], d[i + 3]);
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = alpha;
    if (alpha >= 128) {
      const x = (i / 4) % source.width, y = Math.floor(i / 4 / source.width);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw new Error(`Empty role icon: ${role}`);
  ctx.putImageData(pixels, 0, 0);
  const mask = document.createElement('canvas');
  mask.width = mask.height = 256;
  const out = mask.getContext('2d')!;
  const w = right - left + 1, h = bottom - top + 1, factor = 232 / Math.max(w, h);
  out.imageSmoothingQuality = 'high';
  out.drawImage(source, left, top, w, h, (256 - w * factor) / 2, (256 - h * factor) / 2, w * factor, h * factor);
  masks.set(role, mask); urls.set(role, mask.toDataURL());
}

export function loadRoleIcons(): Promise<void> {
  // A failed image leaves its readable abbreviation in place without blocking others.
  return loading ??= Promise.allSettled(ROLE_NAMES.map(prepare)).then(() => undefined);
}

export function roleMaskUrl(role: string): string | undefined { return urls.get(role); }

export function roleSprite(role: string, color: string): HTMLCanvasElement | undefined {
  const mask = masks.get(role);
  if (!mask) return undefined;
  const key = `${role}:${color}`;
  if (sprites.has(key)) return sprites.get(key);
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 256;
  const ctx = sprite.getContext('2d')!;
  ctx.drawImage(mask, 0, 0); ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color; ctx.fillRect(0, 0, 256, 256);
  if (sprites.size >= 256) sprites.delete(sprites.keys().next().value!);
  sprites.set(key, sprite);
  return sprite;
}
