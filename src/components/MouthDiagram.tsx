import type { MouthShapeType } from '../types/echoroom.ts';

export function MouthDiagram({ type }: { type: MouthShapeType }) {
  return (
    <svg
      viewBox="0 0 120 76"
      className="w-full h-20 rounded-xl bg-[#FFF9F0] dark:bg-[#101828] border border-[#1A2E4A]/10 dark:border-white/10"
      aria-label={`Mouth articulation guide for ${type}`}
    >
      <defs>
        <marker
          id="mouth-arrow"
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#2EC4B6" />
        </marker>
      </defs>
      {/* Mouth outline */}
      <path
        d={
          type === 'vowel_long'
            ? 'M18 38 Q60 12 102 38 Q60 60 18 38 Z'
            : type === 'vowel_short'
              ? 'M32 38 Q60 22 88 38 Q60 54 32 38 Z'
              : 'M24 38 Q60 16 96 38 Q60 62 24 38 Z'
        }
        fill="#FFE3E3"
        stroke="#FF6B6B"
        strokeWidth="2.5"
      />

      {/* Upper & lower teeth */}
      <path d="M36 31 Q60 24 84 31 L82 36 Q60 32 38 36 Z" fill="#FFFFFF" stroke="#1A2E4A" strokeWidth="1.2" />

      {/* Tongue placement by phoneme type */}
      {type === 'th' && (
        <>
          <path d="M44 43 Q60 30 76 43 Q60 52 44 43 Z" fill="#FF8FA3" stroke="#E85555" strokeWidth="1.4" />
          <path d="M52 29 L68 29" stroke="#2EC4B6" strokeWidth="2.5" strokeDasharray="3 2" />
          <text x="60" y="69" textAnchor="middle" fontSize="9" fill="#1E9E92" fontWeight="700">
            Tongue tip between teeth
          </text>
        </>
      )}

      {type === 'r_vs_l' && (
        <>
          <path d="M42 46 Q62 26 74 44" fill="none" stroke="#8B7CF6" strokeWidth="5" strokeLinecap="round" />
          <circle cx="60" cy="30" r="3.5" fill="#2EC4B6" />
          <text x="60" y="69" textAnchor="middle" fontSize="9" fill="#6B5DD3" fontWeight="700">
            Float for /r/ · Tap ridge for /l/
          </text>
        </>
      )}

      {type === 'final_stop' && (
        <>
          <path d="M44 46 Q60 34 76 46" fill="none" stroke="#FF6B6B" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 35 L60 22" stroke="#2EC4B6" strokeWidth="2.2" markerEnd="url(#mouth-arrow)" />
          <text x="60" y="69" textAnchor="middle" fontSize="9" fill="#1E9E92" fontWeight="700">
            Crisp release airflow
          </text>
        </>
      )}

      {type === 'vowel_long' && (
        <>
          <path d="M16 38 L8 38 M104 38 L112 38" stroke="#2EC4B6" strokeWidth="2.5" strokeLinecap="round" />
          <text x="60" y="69" textAnchor="middle" fontSize="9" fill="#1E9E92" fontWeight="700">
            Wide gentle smile, hold long
          </text>
        </>
      )}

      {type === 'vowel_short' && (
        <>
          <circle cx="60" cy="42" r="5" fill="#FFD166" opacity="0.85" />
          <text x="60" y="69" textAnchor="middle" fontSize="9" fill="#B45309" fontWeight="700">
            Relaxed jaw, short pulse
          </text>
        </>
      )}

      {type === 'stress' && (
        <>
          <path d="M26 42 Q44 42 56 26 T92 40" fill="none" stroke="#8B7CF6" strokeWidth="2.8" strokeLinecap="round" />
          <text x="60" y="69" textAnchor="middle" fontSize="9" fill="#6B5DD3" fontWeight="700">
            Pitch peak on stressed beat
          </text>
        </>
      )}
    </svg>
  );
}
