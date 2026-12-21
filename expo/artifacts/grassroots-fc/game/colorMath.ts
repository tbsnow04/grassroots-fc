export type GradientStop = { position: number; color: string };
export type HalftoneDot={x:number;y:number;radius:number};

/** Dot radius grows evenly from zero to touching across the requested fade band. */
export function halftoneDotGrid(
  width:number,
  height:number,
  band:[number,number]=[0.5,0.8],
  spacing=32,
):HalftoneDot[] {
  const [start,end]=band;
  if(!(width>0&&height>0&&start>=0&&end<=1&&end>start&&spacing>0)) {
    throw new Error('Halftone dimensions and fade band must be positive and ordered within 0–1.');
  }
  const top=height*start,bottom=height*end;
  const dots:HalftoneDot[]=[];
  const rowCount=Math.ceil((bottom-top)/spacing);
  for(let row=0;row<=rowCount;row++) {
    const y=Math.min(bottom,top+row*spacing);
    const progress=Math.min(1,(y-top)/(bottom-top));
    for(let x=spacing/2;x<width;x+=spacing) {
      dots.push({x,y:Math.min(y,bottom),radius:spacing*progress/2});
    }
  }
  return dots;
}

function parseHexColor(hex: string): [number, number, number] {
  const raw = hex.trim().replace(/^#/, '');
  const expanded = raw.length === 3
    ? raw.split('').map(char => `${char}${char}`).join('')
    : raw;
  if (!/^[\da-f]{6}$/i.test(expanded)) {
    throw new Error(`Expected a six-digit hex colour, received "${hex}".`);
  }
  return [0, 2, 4].map(offset => Number.parseInt(expanded.slice(offset, offset + 2), 16) / 255) as
    [number, number, number];
}

function linearize(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function encodeSrgb(value: number): number {
  const bounded = Math.min(1, Math.max(0, value));
  return bounded <= 0.0031308 ? bounded * 12.92 : 1.055 * bounded ** (1 / 2.4) - 0.055;
}

function toOklab(hex: string): [number, number, number] {
  const [red, green, blue] = parseHexColor(hex).map(linearize);
  const l = 0.4122214708 * red! + 0.5363325363 * green! + 0.0514459929 * blue!;
  const m = 0.2119034982 * red! + 0.6806995451 * green! + 0.1073969566 * blue!;
  const s = 0.0883024619 * red! + 0.2817188376 * green! + 0.6299787005 * blue!;
  const lRoot = Math.cbrt(l), mRoot = Math.cbrt(m), sRoot = Math.cbrt(s);
  return [
    0.2104542553 * lRoot + 0.793617785 * mRoot - 0.0040720468 * sRoot,
    1.9779984951 * lRoot - 2.428592205 * mRoot + 0.4505937099 * sRoot,
    0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.808675766 * sRoot,
  ];
}

function fromOklab(lightness: number, a: number, b: number): string {
  const lRoot = lightness + 0.3963377774 * a + 0.2158037573 * b;
  const mRoot = lightness - 0.1055613458 * a - 0.0638541728 * b;
  const sRoot = lightness - 0.0894841775 * a - 1.291485548 * b;
  const l = lRoot ** 3, m = mRoot ** 3, s = sRoot ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${channels.map(channel => Math.round(encodeSrgb(channel) * 255)
    .toString(16).padStart(2, '0')).join('')}`;
}

function toOklch(hex: string): [number, number, number] {
  const [lightness, a, b] = toOklab(hex);
  return [lightness, Math.hypot(a, b), Math.atan2(b, a)];
}

export function oklabChroma(hex: string): number {
  return toOklch(hex)[1];
}

/** Produces perceptually spaced colour stops with a solid section and short transition band. */
export function oklabGradientStops(
  main: string,
  second: string,
  band: [number, number] = [0.5, 0.8],
  intervals = 12,
): GradientStop[] {
  const [start, end] = band;
  if (!(start >= 0 && end <= 1 && end > start) || !Number.isInteger(intervals) || intervals < 2) {
    throw new Error('Gradient band must be ordered within 0–1 and use at least two intervals.');
  }
  const mainLch = toOklch(main);
  const secondLch = toOklch(second);
  const hueDelta = ((secondLch[2] - mainLch[2] + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const stops: GradientStop[] = [{ position: 0, color: main }, { position: start, color: main }];
  for (let index = 1; index < intervals; index++) {
    const amount = index / intervals;
    const lightness = mainLch[0] + (secondLch[0] - mainLch[0]) * amount;
    const chroma = mainLch[1] + (secondLch[1] - mainLch[1]) * amount;
    const hue = mainLch[2] + hueDelta * amount;
    stops.push({
      position: start + (end - start) * amount,
      color: fromOklab(lightness, chroma * Math.cos(hue), chroma * Math.sin(hue)),
    });
  }
  stops.push({ position: end, color: second }, { position: 1, color: second });
  return stops;
}

function relativeLuminance(hex: string): number {
  const [red, green, blue] = parseHexColor(hex).map(linearize);
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

export function colorContrast(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)]
    .sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

/** Keeps the chosen badge field when readable; otherwise picks a contrasting neutral tile. */
export function emblemTileBackground(
  field: string,
  metal: string,
  darkNeutral: string,
  lightNeutral: string,
): string {
  if (colorContrast(field, metal) >= 3) return field;
  return colorContrast(darkNeutral, metal) >= colorContrast(lightNeutral, metal)
    ? darkNeutral
    : lightNeutral;
}
