import { useId } from 'react';
import {
  BAR, BAR_WIDTH, BODY, COWL, DASHES, DASH_WIDTH, HALO_RADIUS, LOGO_COLORS, MUDGUARD, ROAD, ROAD_WIDTH,
  SMALL_BAR_WIDTH, SMALL_ROAD_WIDTH, SMALL_STOP_RADIUS, STOPS, STOP_RADIUS, TILE_RADIUS, TRANSFORM, WAVES, WHEEL,
} from './logoGeometry';

// PASAKJA logo: the front of a tricycle seen from the driver's seat. Inside the windshield a zigzag
// road links five stops, one for each town (Carrascal, Cantilan, Madrid, Carmen, Lanuza); below it
// are the handlebar, the headlight cowl and the front wheel. The shapes come from
// scripts/brand/build-logo.mjs; run it after changing scripts/brand/logo-geometry.mjs.
//
// "color" is the orange app tile with a white tricycle and dark stops. "inverse" is a white tile
// with an orange tricycle, for orange backgrounds.
// Below 64 px the dashes and rings would be thinner than a pixel, so small marks use a thicker road
// and handlebar, bigger stops and a plain gradient.

const VARIANTS = { color: LOGO_COLORS.main, inverse: LOGO_COLORS.inverse } as const;

export function LogoMark({ width = 40, variant = 'color', className = '', title }: {
  width?: number;
  variant?: keyof typeof VARIANTS;
  className?: string;
  title?: string;
}) {
  const c = VARIANTS[variant];
  const full = width >= 64;
  const id = `pk${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg width={width} height={width} viewBox="0 0 1024 1024" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <defs>
        <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.tileFrom}/>
          <stop offset=".5" stopColor={c.tileMid}/>
          <stop offset="1" stopColor={c.tileTo}/>
        </linearGradient>
        <clipPath id={`${id}-clip`}><rect width="1024" height="1024" rx={TILE_RADIUS}/></clipPath>
      </defs>
      <rect width="1024" height="1024" rx={TILE_RADIUS} fill={`url(#${id}-tile)`}/>
      {full && c.waveOpacity > 0 && (
        <g clipPath={`url(#${id}-clip)`} fillOpacity={c.waveOpacity}>
          {WAVES.map(wave => <path key={wave.d} d={wave.d} fill={wave.light ? c.waveLight : c.waveDark}/>)}
        </g>
      )}
      <g transform={TRANSFORM}>
        <path d={BODY} fill={c.shape} fillRule="evenodd"/>
        <path d={ROAD} fill="none" stroke={c.shape} strokeWidth={full ? ROAD_WIDTH : SMALL_ROAD_WIDTH} strokeLinecap="round" strokeLinejoin="round"/>
        {full && (
          <>
            <g fill={c.shape}>
              {STOPS.map(stop => <circle key={stop.name} cx={stop.x} cy={stop.y} r={HALO_RADIUS}/>)}
            </g>
            <g fill="none" stroke={c.dash} strokeWidth={DASH_WIDTH} strokeLinecap="round">
              {DASHES.map(d => <path key={d} d={d}/>)}
            </g>
          </>
        )}
        <g fill={c.stop}>
          {STOPS.map(stop => <circle key={stop.name} cx={stop.x} cy={stop.y} r={full ? STOP_RADIUS : SMALL_STOP_RADIUS}/>)}
        </g>
        <path d={BAR} stroke={c.shape} strokeWidth={full ? BAR_WIDTH : SMALL_BAR_WIDTH} strokeLinecap="round"/>
        <ellipse cx={COWL.cx} cy={COWL.cy} rx={COWL.rx} ry={COWL.ry} fill={c.shape}/>
        <path d={MUDGUARD} fill={c.guard}/>
        <rect x={WHEEL.x} y={WHEEL.y} width={WHEEL.width} height={WHEEL.height} rx={WHEEL.rx} fill={c.shape}/>
      </g>
    </svg>
  );
}

// Mark plus the "pasakja." wordmark. "light" is for orange or dark backgrounds.
export function Logo({ width = 40, tone = 'dark', variant = 'color', tagline, className = '' }: {
  width?: number;
  tone?: 'dark' | 'light';
  variant?: keyof typeof VARIANTS;
  tagline?: string;
  className?: string;
}) {
  return (
    <span className={`brand-lockup${tone === 'light' ? ' brand-lockup--light' : ''} ${className}`}>
      <LogoMark width={width} variant={variant}/>
      <span className="brand-lockup__text">
        <span className="brand-lockup__name">pasakja<span className="brand-lockup__dot" aria-hidden="true">.</span></span>
        {tagline && <span className="brand-lockup__tagline">{tagline}</span>}
      </span>
    </span>
  );
}
