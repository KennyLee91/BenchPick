const paths: Record<string, string> = {
  export: 'M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3M12 3v12m-5-5 5 5 5-5',
  open: 'M14 4h6v6M20 4l-9 9M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4',
  import: 'M3 11h18M9 4v16M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  swap: 'M4 8h16l-4-4M20 16H4l4 4',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M4 12l5 5L20 6',
  right: 'm9 5 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  dot: 'M12 3v18M3 12h18M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  chart: 'M3 3v18h18M7 15l4-6 4 2 5-7',
  reset: 'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  info: 'M12 11v5m0-9v.5M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0',
}
export const icon = (name: string, size = 16) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
export const mark = `<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#075b4d"/><path d="M7 23L14 12L24 8" fill="none" stroke="#9bf2c2" stroke-width="2.4"/><g fill="#fff"><circle cx="7" cy="23" r="2.5"/><circle cx="14" cy="12" r="2.6"/><circle cx="24" cy="8" r="2.5"/></g><circle cx="23" cy="20" r="2.4" fill="#58ad98"/></svg>`
