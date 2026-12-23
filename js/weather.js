// One ordering for the setup menu, the L shortcut, the dashboard and all shaders.
export const weather = [
  { name: 'Wet Night (RainFX)', short: 'Wet Night', icon: 'rain', hour: 21, wet: 0.836 },
  { name: 'Dry Midnight', short: 'Midnight', icon: 'moon', hour: 0 },
  { name: 'Heavy Thunderstorm', short: 'Storm', icon: 'storm', hour: 22, wet: 1, storm: 1 },
  { name: 'Dense Night Fog', short: 'Fog', icon: 'moon', hour: 4, fog: 1 },
  { name: 'Golden Sunset', short: 'Sunset', icon: 'sun', hour: 18, sunset: 1 },
  { name: 'Dusk Twilight', short: 'Twilight', icon: 'moon', hour: 19, twilight: 1 },
  { name: 'Clear Sunny Day', short: 'Day', icon: 'sun', hour: 12, daylight: 1 },
];
export const climates = weather.map((preset) => preset.name);
