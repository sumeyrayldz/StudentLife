export type CategoryIconName = 'food' | 'bus' | 'home' | 'game' | 'clothing' | 'coins' | 'ellipsis';

export function CategoryIcon({ icon }: { icon: CategoryIconName }) {
  const drawings = {
    food: <><path d="M4 3v7M7 3v7M10 3v7M7 10v11M17 3v18M17 3c3 2 3 6 0 8" /></>,
    bus: <><rect x="4" y="3" width="16" height="16" rx="3" /><path d="M4 11h16M8 19l-2 2M16 19l2 2M8 7h.01M16 7h.01" /><circle cx="8" cy="15" r="1" /><circle cx="16" cy="15" r="1" /></>,
    home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" />,
    game: <><path d="M6 9h12a4 4 0 0 1 3.8 5.2l-1 3.2a2.5 2.5 0 0 1-4.1 1.1L14 16h-4l-2.7 2.5a2.5 2.5 0 0 1-4.1-1.1l-1-3.2A4 4 0 0 1 6 9Z" /><path d="M7 12v4M5 14h4M16 13h.01M18 15h.01" /></>,
    clothing: <><path d="m8 4 4-2 4 2 5 3-3 5-3-2v12H9V10l-3 2-3-5 5-3Z" /><path d="M10 3c0 2 1 3 2 3s2-1 2-3" /></>,
    coins: <><ellipse cx="9" cy="7" rx="6" ry="3" /><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 11v4c0 1.7 2.7 3 6 3 1.1 0 2.1-.1 3-.4" /><ellipse cx="16" cy="16" rx="5" ry="2.5" /><path d="M11 16v3c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-3" /></>,
    ellipsis: <><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" /></>,
  };

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{drawings[icon]}</svg>;
}
