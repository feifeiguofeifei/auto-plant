const S = (inner, vb = '0 0 24 24') => '<svg viewBox="' + vb + '" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
export const ICONS = {
  grid: S('<rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.4"/><path d="M6.8 7h.4M17 7h.4M6.8 17h.4M17 17h.4" stroke-width="2.4"/>'),
  press: S('<path d="M4 4.5h16v4H4zM4 19.5h16v-3.2H4z"/><path d="M7 15.5h10v-2.2H7zM12 8.5v3.2"/><path d="M9.6 10.7 12 13l2.4-2.3M9.2 3v-.8M14.8 3v-.8" />'),
  robot: S('<path d="M5 20.5h14M7.5 20.5v-3.2h5v3.2"/><path d="M10 17.3V13l5.6-5.4"/><circle cx="10" cy="12.6" r="1.5"/><circle cx="16.4" cy="7.2" r="1.7"/><path d="M17.8 6.2 20 4.4M20 4.4l-1.5-.2M20 4.4l-.3 1.5"/><path d="M13.8 14.8h2.6v3.2"/>'),
  spray: S('<path d="M4 8.5h5.5v7H4zM9.5 11.8l5.5-1.6v3.6l-5.5 1.6"/><path d="M17.5 7.2h2.2M17.8 10.2h3M18.2 13.2h1.8M17.3 16.3h2.3"/><circle cx="6.7" cy="6" r="1.2"/>'),
  car: S('<path d="M3.2 15.2v-2.4l1.7-1 1.9-3.6c.4-.8 1-1.2 1.8-1.2h6.8c.8 0 1.5.4 1.9 1.2l1.8 3.6 1.7 1v2.4"/><path d="M3.2 15.2h17.6M6.5 15.2v2.1h2.8v-2.1M14.7 15.2v2.1h2.8v-2.1M6.7 11.8h10.6"/><circle cx="7.9" cy="15.1" r=".4" fill="currentColor"/><circle cx="16.1" cy="15.1" r=".4" fill="currentColor"/>'),
  bolt: S('<path d="M13.2 2.8 5.4 13.2h5.2l-.8 8 8-10.6h-5.3l.7-7.8Z"/>'),
  box: S('<path d="M12 2.8 20 7v10l-8 4.2L4 17V7l8-4.2Z"/><path d="M4.3 7.1 12 11.2l7.7-4.1M12 11.2v9.6"/><path d="M7.9 4.9l8 4.2v3.4"/>'),
  gauge: S('<path d="M4.2 17.2a8.6 8.6 0 1 1 15.6 0"/><path d="M12 13.2l3.8-3.7"/><circle cx="12" cy="13.6" r="1.35"/><path d="M5.6 13.8l1.6.4M18.4 13.8l-1.6.4M12 5.4v1.7M7.6 7.2l1.1 1.3M16.4 7.2l-1.1 1.3"/>'),
  leaf: S('<path d="M19.8 4.2C12 4.3 5.2 7.6 4.3 14.2c-.5 3.3 1.5 5.3 4.4 5.3 6.6 0 10.5-7.2 11.1-15.3Z"/><path d="M4.2 20c2.4-4.3 6.2-7.6 10.9-10.4"/>'),
  close: S('<path d="M6 6l12 12M18 6 6 18"/>'),
  arrow: S('<path d="M5 12h13M13.5 7.5 18 12l-4.5 4.5"/>'),
  target: S('<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2.6v3M12 18.4v3M2.6 12h3M18.4 12h3"/>'),
  back: S('<path d="M19 12H6M10.5 7.5 6 12l4.5 4.5"/>'),
};
