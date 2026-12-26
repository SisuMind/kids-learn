interface PetArtProps {
  stage: 'egg' | 'baby' | 'buddy' | 'guardian';
  mood: 'happy' | 'ok' | 'sad';
  size?: number;
}

export function PetArt({ stage, mood, size = 210 }: PetArtProps) {
  const eye = mood === 'happy' ? 'M0 0' : mood === 'sad' ? 'M-5 -2l5 4 5-4' : 'M-4 0h8';
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" role="img" aria-label="虚拟宠物">
      <ellipse cx="120" cy="212" rx="70" ry="12" fill="#dfe9dc" />
      {stage === 'egg' ? (
        <>
          <path d="M120 52c31 0 54 46 54 88a54 54 0 01-108 0c0-42 23-88 54-88z" fill="#fffaf0" stroke="#0c3f8c" strokeWidth="4" />
          <path d="M84 120l14 10 12-8 14 10 14-8 14 10 10-6" fill="none" stroke="#14919b" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="104" cy="148" r="4" fill="#0c3f8c" />
          <circle cx="136" cy="148" r="4" fill="#0c3f8c" />
          <path d="M114 158q6 6 12 0" fill="none" stroke="#0c3f8c" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          {stage === 'guardian' && (
            <>
              <path d="M62 84L48 40l34 18M178 84l14-44-34 18" fill="#9af387" stroke="#0c3f8c" strokeWidth="4" strokeLinejoin="round" />
              <circle cx="120" cy="34" r="9" fill="#f6c453" stroke="#0c3f8c" strokeWidth="3" />
            </>
          )}
          <path d="M74 78l-12-34 30 16M166 78l12-34-30 16" fill="#9af387" stroke="#0c3f8c" strokeWidth="4" strokeLinejoin="round" />
          <ellipse cx="120" cy="138" rx={stage === 'baby' ? 62 : 70} ry={stage === 'baby' ? 58 : 64} fill="#e6f6e4" stroke="#0c3f8c" strokeWidth="4" />
          <ellipse cx="120" cy="164" rx="38" ry="30" fill="#fffaf0" />
          <g transform="translate(96 128)" stroke="#0c3f8c" strokeWidth="3.5" strokeLinecap="round" fill="none">
            <path d={eye} />
          </g>
          <g transform="translate(144 128)" stroke="#0c3f8c" strokeWidth="3.5" strokeLinecap="round" fill="none">
            <path d={eye} />
          </g>
          <path
            d={mood === 'happy' ? 'M108 156q12 12 24 0' : mood === 'sad' ? 'M110 164q10-8 20 0' : 'M110 158q10 6 20 0'}
            fill="none"
            stroke="#0c3f8c"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="84" cy="148" r="7" fill="#f6b3a8" opacity="0.75" />
          <circle cx="156" cy="148" r="7" fill="#f6b3a8" opacity="0.75" />
          <path d="M58 140c-14 4-16 22-4 28M182 140c14 4 16 22 4 28" fill="none" stroke="#0c3f8c" strokeWidth="3.5" strokeLinecap="round" />
          {stage !== 'baby' && (
            <path d="M92 198l-10 14M148 198l10 14" stroke="#0c3f8c" strokeWidth="4" strokeLinecap="round" />
          )}
        </>
      )}
      {mood === 'happy' && (
        <g fill="#f6c453">
          <path d="M44 72l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
          <path d="M196 56l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" />
        </g>
      )}
    </svg>
  );
}
