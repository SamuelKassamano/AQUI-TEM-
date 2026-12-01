import React from 'react';
import { useLocation } from 'react-router-dom';

const SNOWFLAKES = [
  { id: 1, left: '3%', size: 12, duration: 11, delay: 0, opacity: 0.65, char: '❄' },
  { id: 2, left: '9%', size: 9, duration: 15, delay: 2.2, opacity: 0.48, char: '✦' },
  { id: 3, left: '15%', size: 14, duration: 13, delay: 4.5, opacity: 0.6, char: '❄' },
  { id: 4, left: '22%', size: 10, duration: 16, delay: 1.1, opacity: 0.5, char: '❅' },
  { id: 5, left: '29%', size: 13, duration: 12, delay: 6.0, opacity: 0.58, char: '❄' },
  { id: 6, left: '36%', size: 8, duration: 14, delay: 3.3, opacity: 0.45, char: '✦' },
  { id: 7, left: '43%', size: 15, duration: 17, delay: 0.7, opacity: 0.62, char: '❅' },
  { id: 8, left: '51%', size: 10, duration: 12.5, delay: 5.2, opacity: 0.5, char: '❄' },
  { id: 9, left: '58%', size: 13, duration: 15.5, delay: 2.8, opacity: 0.55, char: '❅' },
  { id: 10, left: '65%', size: 9, duration: 11.5, delay: 7.1, opacity: 0.48, char: '✦' },
  { id: 11, left: '72%', size: 14, duration: 14.5, delay: 1.8, opacity: 0.62, char: '❄' },
  { id: 12, left: '79%', size: 11, duration: 16.5, delay: 4.1, opacity: 0.52, char: '❅' },
  { id: 13, left: '86%', size: 13, duration: 13.5, delay: 0.4, opacity: 0.6, char: '❄' },
  { id: 14, left: '93%', size: 10, duration: 15, delay: 3.9, opacity: 0.5, char: '✦' },
  { id: 15, left: '18%', size: 11, duration: 18, delay: 8.2, opacity: 0.44, char: '❅' },
  { id: 16, left: '47%', size: 12, duration: 13.8, delay: 6.7, opacity: 0.54, char: '❄' },
  { id: 17, left: '68%', size: 10, duration: 16.2, delay: 9.0, opacity: 0.46, char: '❅' },
  { id: 18, left: '89%', size: 14, duration: 12.2, delay: 5.5, opacity: 0.58, char: '❄' }
];

const FAIRY_LIGHTS = [
  '#EF4444', '#FACC15', '#22C55E', '#FF6500', '#FDE047',
  '#EF4444', '#22C55E', '#FACC15', '#FF6500', '#EF4444',
  '#22C55E', '#FDE047', '#FF6500', '#EF4444', '#22C55E',
  '#FACC15', '#FF6500', '#EF4444', '#22C55E', '#FDE047'
];

export function ChristmasFairyLights({ className = '' }) {
  return (
    <div className={`christmas-lights-strand ${className}`} aria-hidden="true">
      <div className="christmas-lights-wire" />
      <div className="christmas-lights-bulbs">
        {FAIRY_LIGHTS.map((color, idx) => (
          <span
            key={idx}
            className="christmas-bulb"
            style={{
              '--bulb-color': color,
              animationDelay: `${(idx % 4) * 0.45}s`
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function ChristmasEffects() {
  const location = useLocation();

  // Manter o painel administrativo e checkout limpos de efeitos decorativos flutuantes
  if (
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/crm')
  ) {
    return null;
  }

  return (
    <div className="christmas-snow-layer" aria-hidden="true">
      {SNOWFLAKES.map((flake) => (
        <span
          key={flake.id}
          className="christmas-snowflake"
          style={{
            left: flake.left,
            fontSize: `${flake.size}px`,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
            opacity: flake.opacity
          }}
        >
          {flake.char}
        </span>
      ))}
    </div>
  );
}
