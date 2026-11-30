import {useEffect, useState} from 'react';
import type {TomMood} from '../tom/types';

interface TomCharacterProps {
  mood: TomMood;
  cleanliness: number;
  hunger: number;
  mouthLevel: number;
  micLevel: number;
  speechText: string;
  activeFoodEmoji: string | null;
  reactionBadge: {id: number; text: string} | null;
  onPetHead: () => void;
  onTickleBelly: () => void;
}

export function TomCharacter({
  mood,
  cleanliness,
  hunger,
  mouthLevel,
  micLevel,
  speechText,
  activeFoodEmoji,
  reactionBadge,
  onPetHead,
  onTickleBelly,
}: TomCharacterProps) {
  const [isBlinking, setIsBlinking] = useState(false);

  // Natural periodic eye blink
  useEffect(() => {
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      window.setTimeout(() => setIsBlinking(false), 140);
    }, 3600);
    return () => window.clearInterval(interval);
  }, []);

  const dirtLevel =
    cleanliness >= 80 ? 0 : cleanliness >= 55 ? 1 : cleanliness >= 30 ? 2 : 3;

  const effectiveMouthOpen =
    mood === 'speaking'
      ? Math.max(0.15, Math.min(1, mouthLevel))
      : mood === 'eating'
        ? 0.72
        : 0;

  const isSquintingHappy =
    mood === 'cleaning' || mood === 'happy' || mood === 'eating';
  const isListening = mood === 'listening';
  const isHungryFace = mood === 'idle' && hunger < 30;

  return (
    <div className="relative flex w-full flex-col items-center overflow-hidden rounded-3xl border border-[#e5dfd4] bg-gradient-to-b from-[#f4efe4] via-[#f7f3eb] to-[#e9decb] px-4 pt-5 pb-4 shadow-[0_8px_28px_rgba(31,27,22,0.06)]">
      {/* Sunlit window backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-4 left-1/2 h-44 w-52 -translate-x-1/2 rounded-t-full border-4 border-[#e5dccb] bg-gradient-to-b from-[#dbeafe]/75 to-[#fef3c7]/55"
      >
        <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-[#e5dccb]" />
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-[#e5dccb]" />
      </div>

      {/* Warm wooden floor strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 border-t border-[#d8cbb4] bg-[#dfcfb6]"
      />

      {/* Top Speech / Status Bubble */}
      <div className="relative z-10 mb-2 flex min-h-[42px] items-center justify-center">
        <div className="relative rounded-2xl border border-[#e4ddd0] bg-white px-4 py-2 text-center text-sm font-medium text-[#1f1b16] shadow-sm">
          <span>{speechText}</span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-[#e4ddd0] bg-white"
          />
        </div>
      </div>

      {/* Floating Feedback Badge (+Coins / Yum / Clean!) */}
      {reactionBadge && (
        <div
          key={reactionBadge.id}
          className="animate-float-up pointer-events-none absolute top-20 right-8 z-20 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-[#1f1b16] shadow-md ring-1 ring-[#e4ddd0]"
        >
          {reactionBadge.text}
        </div>
      )}

      {/* Interactive SVG Talking Tom */}
      <div
        className={`relative z-10 w-full max-w-[300px] sm:max-w-[320px] ${
          mood === 'happy' || mood === 'eating'
            ? 'animate-tom-wiggle'
            : 'animate-tom-breathe'
        }`}
      >
        {/* Soap Bubbles Overlay when Cleaning */}
        {mood === 'cleaning' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20"
          >
            <span
              className="animate-bubble-rise absolute top-24 left-10 text-2xl"
              style={{animationDelay: '0ms'}}
            >
              🫧
            </span>
            <span
              className="animate-bubble-rise absolute top-32 right-8 text-3xl"
              style={{animationDelay: '220ms'}}
            >
              🫧
            </span>
            <span
              className="animate-bubble-rise absolute bottom-20 left-16 text-xl"
              style={{animationDelay: '440ms'}}
            >
              🫧
            </span>
            <span
              className="animate-bubble-rise absolute top-16 right-16 text-xl"
              style={{animationDelay: '650ms'}}
            >
              ✨
            </span>
          </div>
        )}

        {/* Active Eating Food Emoji */}
        {mood === 'eating' && activeFoodEmoji && (
          <div
            aria-hidden="true"
            className="animate-float-up pointer-events-none absolute top-[43%] left-1/2 z-20 -translate-x-1/2 text-4xl"
          >
            {activeFoodEmoji}
          </div>
        )}

        <svg
          viewBox="0 0 320 330"
          className="h-auto w-full select-none drop-shadow-[0_10px_18px_rgba(31,27,22,0.14)]"
          role="img"
          aria-label="Talking Tom cat character"
        >
          {/* Ground shadow */}
          <ellipse
            cx="160"
            cy="308"
            rx="84"
            ry="12"
            fill="rgba(31,27,22,0.14)"
          />

          {/* Tail */}
          <path
            d="M 218 260 Q 278 248 274 195 Q 272 178 258 184 Q 248 190 253 206 Q 256 236 214 244 Z"
            fill="#6b7280"
            stroke="#4b5563"
            strokeWidth="2.5"
          />

          {/* Body */}
          <ellipse
            cx="160"
            cy="236"
            rx="68"
            ry="66"
            fill="#7b8492"
            stroke="#4b5563"
            strokeWidth="3"
          />

          {/* Cream Belly */}
          <ellipse cx="160" cy="242" rx="44" ry="48" fill="#f3efe6" />

          {/* Left & Right Paws (Legs) */}
          <ellipse
            cx="124"
            cy="296"
            rx="24"
            ry="13"
            fill="#7b8492"
            stroke="#4b5563"
            strokeWidth="2.5"
          />
          <ellipse
            cx="196"
            cy="296"
            rx="24"
            ry="13"
            fill="#7b8492"
            stroke="#4b5563"
            strokeWidth="2.5"
          />

          {/* Arms */}
          <ellipse
            cx="94"
            cy="226"
            rx="16"
            ry="32"
            transform="rotate(18 94 226)"
            fill="#7b8492"
            stroke="#4b5563"
            strokeWidth="2.5"
          />
          {/* Right Arm (cups ear when listening!) */}
          {isListening ? (
            <ellipse
              cx="236"
              cy="176"
              rx="15"
              ry="32"
              transform="rotate(-24 236 176)"
              fill="#7b8492"
              stroke="#4b5563"
              strokeWidth="2.5"
            />
          ) : (
            <ellipse
              cx="226"
              cy="226"
              rx="16"
              ry="32"
              transform="rotate(-18 226 226)"
              fill="#7b8492"
              stroke="#4b5563"
              strokeWidth="2.5"
            />
          )}

          {/* Left Ear */}
          <path
            d="M 88 94 L 74 30 Q 73 20 84 25 L 130 62 Z"
            fill="#7b8492"
            stroke="#4b5563"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M 93 84 L 84 40 L 120 66 Z"
            fill="#f5b7b1"
          />

          {/* Right Ear */}
          <path
            d="M 232 94 L 246 30 Q 247 20 236 25 L 190 62 Z"
            fill="#7b8492"
            stroke="#4b5563"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M 227 84 L 236 40 L 200 66 Z"
            fill="#f5b7b1"
          />

          {/* Listening sound wave arcs near right ear */}
          {isListening && (
            <g
              stroke="#ea580c"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
              opacity={0.45 + micLevel * 0.55}
            >
              <path d="M 258 58 Q 272 74 264 92" />
              <path d="M 272 50 Q 290 74 278 100" />
            </g>
          )}

          {/* Head */}
          <ellipse
            cx="160"
            cy="118"
            rx="78"
            ry="68"
            fill="#8892a0"
            stroke="#4b5563"
            strokeWidth="3"
          />

          {/* Forehead Tabby Stripes */}
          <path
            d="M 160 54 L 160 72 M 142 58 L 147 74 M 178 58 L 173 74"
            stroke="#4b5563"
            strokeWidth="4.5"
            strokeLinecap="round"
          />

          {/* Cream Muzzle Cheeks */}
          <ellipse cx="143" cy="137" rx="22" ry="17" fill="#f6f2e9" />
          <ellipse cx="177" cy="137" rx="22" ry="17" fill="#f6f2e9" />

          {/* Eyes */}
          {isSquintingHappy || isBlinking ? (
            <g
              stroke="#1f2937"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            >
              {isSquintingHappy ? (
                <>
                  <path d="M 116 108 Q 130 94 144 108" />
                  <path d="M 176 108 Q 190 94 204 108" />
                </>
              ) : (
                <>
                  <line x1="116" y1="104" x2="144" y2="104" />
                  <line x1="176" y1="104" x2="204" y2="104" />
                </>
              )}
            </g>
          ) : (
            <g>
              {/* Left Eye */}
              <ellipse
                cx="130"
                cy="104"
                rx="16"
                ry={isListening ? 20 : 18}
                fill="#ffffff"
                stroke="#374151"
                strokeWidth="2.5"
              />
              <circle cx="132" cy="105" r="10.5" fill="#22c55e" />
              <circle cx="132" cy="105" r="6" fill="#111827" />
              <circle cx="136" cy="99" r="3" fill="#ffffff" />

              {/* Right Eye */}
              <ellipse
                cx="190"
                cy="104"
                rx="16"
                ry={isListening ? 20 : 18}
                fill="#ffffff"
                stroke="#374151"
                strokeWidth="2.5"
              />
              <circle cx="188" cy="105" r="10.5" fill="#22c55e" />
              <circle cx="188" cy="105" r="6" fill="#111827" />
              <circle cx="192" cy="99" r="3" fill="#ffffff" />

              {isHungryFace && (
                <g stroke="#4b5563" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="115" y1="84" x2="140" y2="89" />
                  <line x1="205" y1="84" x2="180" y2="89" />
                </g>
              )}
            </g>
          )}

          {/* Pink Nose */}
          <path
            d="M 151 124 Q 160 121 169 124 L 160 134 Z"
            fill="#f472b6"
            stroke="#db2777"
            strokeWidth="1.5"
          />

          {/* Whiskers */}
          <g stroke="#4b5563" strokeWidth="2" strokeLinecap="round">
            <line x1="108" y1="132" x2="64" y2="126" />
            <line x1="106" y1="140" x2="62" y2="142" />
            <line x1="109" y1="148" x2="68" y2="156" />
            <line x1="212" y1="132" x2="256" y2="126" />
            <line x1="214" y1="140" x2="258" y2="142" />
            <line x1="211" y1="148" x2="252" y2="156" />
          </g>

          {/* Animated Mouth */}
          {effectiveMouthOpen > 0.05 ? (
            <g>
              <ellipse
                cx="160"
                cy={148 + effectiveMouthOpen * 6}
                rx={11 + effectiveMouthOpen * 6}
                ry={5 + effectiveMouthOpen * 13}
                fill="#7f1d1d"
                stroke="#374151"
                strokeWidth="2.5"
              />
              <ellipse
                cx="160"
                cy={152 + effectiveMouthOpen * 11}
                rx={7 + effectiveMouthOpen * 4}
                ry={3 + effectiveMouthOpen * 4}
                fill="#fb7185"
              />
            </g>
          ) : isHungryFace ? (
            <path
              d="M 146 154 Q 160 146 174 154"
              fill="none"
              stroke="#374151"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M 144 146 Q 152 154 160 146 Q 168 154 176 146"
              fill="none"
              stroke="#374151"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}

          {/* Dirt / Crumb Smudges when Tom needs cleaning */}
          {dirtLevel >= 1 && (
            <g fill="#78553a" opacity="0.58">
              <ellipse cx="122" cy="144" rx="7" ry="4" transform="rotate(-12 122 144)" />
              <circle cx="131" cy="149" r="2.5" />
            </g>
          )}
          {dirtLevel >= 2 && (
            <g fill="#78553a" opacity="0.62">
              <ellipse cx="182" cy="240" rx="11" ry="6" transform="rotate(15 182 240)" />
              <circle cx="170" cy="249" r="3" />
            </g>
          )}
          {dirtLevel >= 3 && (
            <g fill="#78553a" opacity="0.65">
              <ellipse cx="195" cy="128" rx="8" ry="4.5" transform="rotate(20 195 128)" />
              <ellipse cx="140" cy="222" rx="9" ry="5" transform="rotate(-10 140 222)" />
            </g>
          )}

          {/* Clickable Hit Targets (Head to Pet, Belly to Tickle) */}
          <ellipse
            cx="160"
            cy="108"
            rx="76"
            ry="64"
            fill="transparent"
            className="cursor-pointer"
            onClick={onPetHead}
            role="button"
            tabIndex={0}
            aria-label="Pet Tom's head"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onPetHead();
              }
            }}
          />
          <ellipse
            cx="160"
            cy="242"
            rx="54"
            ry="54"
            fill="transparent"
            className="cursor-pointer"
            onClick={onTickleBelly}
            role="button"
            tabIndex={0}
            aria-label="Tickle Tom's belly"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onTickleBelly();
              }
            }}
          />
        </svg>
      </div>

      {/* Subtle tap hint */}
      <p className="relative z-10 mt-1 text-xs font-medium text-[#6e6456]">
        Tap Tom&apos;s head to pet or belly to tickle
      </p>
    </div>
  );
}
