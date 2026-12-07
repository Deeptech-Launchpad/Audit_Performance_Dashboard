// Gold / silver / bronze medal with the place number on it. Used by the Overview Top 3 lists and the Champions pop-up.
import { useId } from 'react';

// light, middle and dark metal, then the number
const METAL = {
  gold: ['#ffe58a', '#f3bf2f', '#b87d0a', '#553600'],
  silver: ['#f7f9fb', '#c9d0d8', '#7f8b99', '#2b3542'],
  bronze: ['#f0b98a', '#cd8347', '#8a4a1c', '#3a1a04'],
};
export const MEDALS = [['gold', 'Gold', '1st'], ['silver', 'Silver', '2nd'], ['bronze', 'Bronze', '3rd']];

/** place = 1, 2 or 3 */
export default function Medal({ place }) {
  const id = `medal${useId().replace(/:/g, '')}`;
  if (!MEDALS[place - 1]) return null;
  const [key, name, nth] = MEDALS[place - 1]; const [light, mid, dark, ink] = METAL[key];
  return (
    <svg className="medal" viewBox="0 0 32 40" role="img" aria-label={`${name} medal, ${nth} place`}>
      <title>{`${name} – ${nth}`}</title>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={light} /><stop offset=".55" stopColor={mid} /><stop offset="1" stopColor={dark} /></linearGradient></defs>
      <path d="M5 0h8l6.5 15h-8z" fill="#2a63c4" /><path d="M27 0h-8l-6.5 15h8z" fill="#3f82e6" />
      <circle cx="16" cy="26" r="13" fill={`url(#${id})`} stroke={dark} strokeWidth="1" />
      <circle cx="16" cy="26" r="9.8" fill={mid} stroke={light} strokeWidth="1" />
      <text x="16" y="31" textAnchor="middle" fontSize="14" fontWeight="800" fill={ink}>{place}</text>
    </svg>
  );
}
