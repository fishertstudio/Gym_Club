import type { Brand } from '@workspace/api-client-react';

type Rgb = [number, number, number];

function parseHex(hex: string, fallback: Rgb): Rgb {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.replace(/./g, '$&$&') : clean.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(full)) return fallback;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb =>
  a.map((v, i) => v + (b[i] - v) * t) as Rgb;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function hsl(rgb: Rgb): string {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return `${(h * 60).toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%`;
}

const WHITE: Rgb = [244, 246, 248];
const BLACK: Rgb = [18, 20, 22];

/** Deriva todo el tema desde los tres colores configurables de la marca. */
export function applyBrandTheme(brand: Brand): void {
  const bg = parseHex(brand.backgroundColor, [19, 20, 22]);
  const surface = parseHex(brand.surfaceColor, [29, 31, 34]);
  const accent = parseHex(brand.accentColor, [232, 236, 240]);
  const fg = contrast(bg, WHITE) >= contrast(bg, BLACK) ? WHITE : BLACK;
  const onAccent = contrast(accent, WHITE) >= contrast(accent, BLACK) ? WHITE : BLACK;

  // El acento usado como texto se acerca al color de lectura hasta ser legible.
  let ink = accent;
  for (let t = 0; t <= 1 && Math.min(contrast(ink, bg), contrast(ink, surface)) < 4.6; t += 0.1) {
    ink = mix(accent, fg, t);
  }

  const vars: Record<string, Rgb> = {
    background: bg,
    foreground: fg,
    card: surface,
    'card-foreground': fg,
    'card-border': mix(surface, fg, 0.1),
    border: mix(bg, fg, 0.16),
    input: mix(bg, fg, 0.36),
    popover: mix(surface, fg, 0.03),
    'popover-foreground': fg,
    'popover-border': mix(surface, fg, 0.16),
    primary: accent,
    'primary-foreground': onAccent,
    'accent-ink': ink,
    ring: ink,
    secondary: mix(surface, fg, 0.08),
    'secondary-foreground': fg,
    muted: mix(surface, fg, 0.06),
    'muted-foreground': mix(bg, fg, 0.68),
    accent: mix(surface, fg, 0.09),
    'accent-foreground': fg,
    sidebar: mix(bg, surface, 0.5),
    'sidebar-foreground': fg,
    'sidebar-border': mix(bg, fg, 0.14),
    'sidebar-primary': accent,
    'sidebar-primary-foreground': onAccent,
    'sidebar-accent': mix(surface, fg, 0.07),
    'sidebar-accent-foreground': fg,
    'sidebar-ring': ink,
    'chart-1': accent,
    'chart-2': mix(bg, fg, 0.7),
    'chart-3': mix(bg, fg, 0.54),
    'chart-4': mix(bg, fg, 0.4),
    'chart-5': mix(bg, fg, 0.28),
  };

  const root = document.documentElement;
  for (const [name, value] of Object.entries(vars)) {
    root.style.setProperty(`--${name}`, hsl(value));
  }
  const dark = fg === WHITE;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.style.setProperty('--destructive', dark ? '6 82% 68%' : '4 68% 42%');
  root.style.setProperty('--destructive-foreground', dark ? '6 45% 9%' : '0 20% 97%');
  root.style.setProperty('--ok', dark ? '158 48% 58%' : '160 70% 26%');
  root.style.setProperty('--warn', dark ? '38 88% 64%' : '32 85% 30%');

  const css = (c: Rgb) => `rgb(${c.map(Math.round).join(',')})`;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon) {
    if (brand.logoUrl) {
      icon.removeAttribute('type');
      icon.href = brand.logoUrl;
    } else {
      icon.href = `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="5" fill="${css(accent)}"/><path d="M7 6h6v20H7zM19 6h6v20h-6zM13 13h6v6h-6zM3 11h4v10H3zM25 11h4v10h-4z" fill="${css(onAccent)}"/></svg>`,
      )}`;
    }
  }
}
