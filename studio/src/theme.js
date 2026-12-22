// Every color in the app comes from these six numbers.
export const LOOKS = {
  Midnight: { light:false, hue:262, color:70, dark:62, contrast:50, glow:70 },
  Ink:      { light:false, hue:262, color:0,  dark:78, contrast:55, glow:55 },
  Paper:    { light:true,  hue:262, color:0,  dark:20, contrast:60, glow:55 },
  Harbor:  { light:false, hue:228, color:45, dark:20, contrast:45, glow:60 },
  Pine:     { light:false, hue:168, color:45, dark:55, contrast:45, glow:60 },
  Dusk:     { light:false, hue:312, color:42, dark:45, contrast:45, glow:60 },
};
export function oklch(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + .3963377774*a + .2158037573*b) ** 3, m = (L - .1055613458*a - .0638541728*b) ** 3, s = (L - .0894841775*a - 1.291485548*b) ** 3;
  return [4.0767416621*l - 3.3077115913*m + .2309699292*s, -1.2684380046*l + 2.6097574011*m - .3413193965*s, -.0041960863*l - .7034186147*m + 1.707614701*s]
    .map(v => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= .0031308 ? 12.92*v : 1.055 * v ** (1/2.4) - .055)); });
}
const css = (...a) => `rgb(${oklch(...a).join(' ')})`;
export function tokens(t) {
  const c = t.color / 100, k = t.contrast / 100, d = t.dark / 100, h = t.hue, n = c * .045;
  if (t.light) {
    const b = .975 - d * .1;
    return { scheme:'light', blend:'multiply', bg:css(b,n*.35,h), sunk:css(b-.035,n*.45,h), surface:css(b-.035,n*.45,h), raised:css(Math.min(1,b+.022),n*.15,h), hover:css(b-.075,n*.6,h), pop:css(Math.min(1,b+.025),n*.1,h), line:css(b-.14,n*.6,h),
      text:css(.36-.17*k,n*.8,h), muted:css(.47-.06*k-d*.03,n*.7,h), accent:css(.3+.14*c,.14*c,h), accentHover:css(.38+.14*c,.14*c,h), on:css(.985,0,h),
      case:css(b-.095,n*.6,h), cap:css(Math.min(1,b+.02),n*.15,h), capHover:css(b-.03,n*.3,h), legend:css(.36-.1*k,n*.8,h), glow:(t.glow/100).toFixed(2), shadow:'rgb(0 0 0/.16)', veil:'rgb(0 0 0/.25)' };
  }
  const b = .275 - d * .17;
  return { scheme:'dark', blend:'screen', bg:css(b,n,h), sunk:css(b-.03,n,h), surface:css(b+.045,n*1.1,h), raised:css(b+.075,n*1.2,h), hover:css(b+.11,n*1.3,h), pop:css(b+.085,n*1.2,h), line:css(b+.15,n*1.3,h),
    text:css(.83+.12*k,n*.35,h), muted:css(.75+.06*k,n*.7,h), accent:css(.9-.14*c,.13*c,h), accentHover:css(.95-.12*c,.11*c,h), on:css(.17,n*.6,h),
    case:css(b-.045,n*.8,h), cap:css(b+.035,n*1.1,h), capHover:css(b+.085,n*1.3,h), legend:css(.72+.12*k,n*.6,h), glow:(t.glow/100).toFixed(2), shadow:'rgb(0 0 0/.45)', veil:'rgb(0 0 0/.5)' };
}
// The look, expressed as LED colors (LEDs need far more saturation than a screen).
export function ledColor(t, level = 1) {
  const c = t.color / 100, x = oklch(.62, .3, t.hue).map(v => (v / 255) ** 2.2 * 255), top = Math.max(...x) || 1;
  const sat = Math.min(.8, c * 1.35);
  return x.map(v => Math.round((255 * (1 - sat) + v / top * 255 * sat) * level));
}
export function knobLevels(t) {
  const c = Math.min(1, t.color / 60), H = [262, 312, 158, 25];
  return H.map(h => { const d = Math.abs(((t.hue - h + 540) % 360) - 180); return Math.round(52 * (1 - c) + 120 * c * Math.max(0, 1 - d / 75) ** 1.4); });
}
