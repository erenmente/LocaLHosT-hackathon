// Test vericisinin ikonları: tek tip, 24px ızgara, 2px çizgi, renk currentColor'dan gelir.
const svg = (body: string, extra = '') =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`

export const ICONS: Record<string, string> = {
  // YANKI logosu: kaynaktan yayılan ses dalgaları
  logo: `<svg viewBox="0 0 32 32" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
    <circle cx="9" cy="16" r="3" fill="currentColor" stroke="none"/>
    <path d="M15 10.5a7.5 7.5 0 0 1 0 11"/>
    <path d="M19.5 7a12.5 12.5 0 0 1 0 18" opacity=".75"/>
    <path d="M24 3.5a17.5 17.5 0 0 1 0 25" opacity=".45"/>
  </svg>`,
  // Demo: sunum ekranı
  demo: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/><path d="m10 8 4 2-4 2z" fill="currentColor"/>'),
  // Kısa test: hız
  quick: svg('<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>'),
  // Matematik: dört işlem
  math: svg('<path d="M7 4v6M4 7h6M14 7h6M4.5 15.5l5 5M9.5 15.5l-5 5M14 16h6M14 20h6"/>'),
  // Rastgele: karıştır
  shuffle: svg('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  // Yeni tohum: yenile
  refresh: svg('<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'),
  download: svg('<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>'),
  checklist: svg('<path d="m3 6 2 2 3-3M3 13l2 2 3-3M3 20l2 2 3-3M12 6h9M12 13h9M12 20h9"/>'),
  play: svg('<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>'),
  stop: svg('<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>'),
  check: svg('<path d="m5 12 5 5 9-10"/>'),
}

/** data-icon="ad" taşıyan öğelere ikonu yerleştirir. */
export function mountIcons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    el.innerHTML = ICONS[el.dataset.icon!] ?? ''
  })
}
