// The slim photo band on top of the pages (same look as the Overview's top card): one sentence on the left, one number in a ring on the right.
// It only repeats numbers the page already has. Styles: hero-card.css + pages.css.
import { AnimatedValue } from './ui.jsx';

/** fig: { value (text in the ring), fill (0-100), label, line, tone?: good|watch|improve, target?: set error rate, drawn as a small mark } */
export default function PageHero({ eyebrow, title, photo, at = '50% 50%', fig }) {
  const clamp = (n) => Math.max(0, Math.min(100, n || 0));
  return (
    <section className={`hero hero-x hero-page ${photo ? 'has-photo' : ''} ${fig?.tone ? `tone-${fig.tone}` : ''}`} aria-label={`${eyebrow} summary`}>
      {photo && <img className="hero-bg" src={photo} alt="" style={{ objectPosition: at }} />}
      <div className="hero-main">
        <div className="hero-eyebrow">{eyebrow}</div>
        <h2 className="hero-title">{title}</h2>
      </div>
      {fig && (
        <div className="hero-fig">
          <div className={`hero-ring ${fig.target == null ? 'no-mark' : ''}`} style={{ '--p': clamp(fig.fill), '--t': clamp(fig.target) }} title={fig.target == null ? undefined : `The small mark on the ring is the set error rate (${fig.target}%)`}>
            <div className="hero-num"><AnimatedValue value={fig.value} /></div>
          </div>
          <div className="hero-fig-txt"><div className="hero-fig-lbl">{fig.label}</div><span className="hero-target">{fig.line}</span></div>
        </div>
      )}
    </section>
  );
}
