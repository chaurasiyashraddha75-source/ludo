import {
  Coins,
  Droplets,
  Heart,
  Mic,
  MicOff,
  ShoppingBag,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {TomCharacter} from './components/TomCharacter';
import {FOOD_CATALOG, INITIAL_PANTRY} from './tom/foods';
import {
  playBubbleWashSound,
  playCoinBuySound,
  playEatSound,
  playErrorSound,
  playMeowSound,
  playPurrSound,
} from './tom/sound';
import type {
  FoodItem,
  MicStatus,
  PantryInventory,
  PanelTab,
  TomMood,
} from './tom/types';
import {TalkingTomVoiceEngine} from './tom/voiceEngine';

const clampStat = (value: number) => Math.max(0, Math.min(100, value));

export default function App() {
  const [coins, setCoins] = useState(60);
  const [hunger, setHunger] = useState(72);
  const [cleanliness, setCleanliness] = useState(68);
  const [happiness, setHappiness] = useState(82);
  const [pantry, setPantry] = useState<PantryInventory>(INITIAL_PANTRY);
  const [activeTab, setActiveTab] = useState<PanelTab>('pantry');

  const [mood, setMood] = useState<TomMood>('idle');
  const [speechText, setSpeechText] = useState(
    'Hi! Tap Talk to speak and I will repeat you!',
  );
  const [activeFoodEmoji, setActiveFoodEmoji] = useState<string | null>(null);
  const [reactionBadge, setReactionBadge] = useState<{
    id: number;
    text: string;
  } | null>(null);

  const [micStatus, setMicStatus] = useState<MicStatus>('off');
  const [micLevel, setMicLevel] = useState(0);
  const [mouthLevel, setMouthLevel] = useState(0);
  const [isCapturingVoice, setIsCapturingVoice] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [fallbackPhrase, setFallbackPhrase] = useState('');

  const voiceEngineRef = useRef<TalkingTomVoiceEngine | null>(null);
  const moodTimeoutRef = useRef<number | null>(null);
  const badgeCounterRef = useRef(0);

  const showReaction = useCallback((text: string) => {
    badgeCounterRef.current += 1;
    setReactionBadge({id: badgeCounterRef.current, text});
  }, []);

  const scheduleIdleReturn = useCallback(
    (delayMs: number, idleMessage?: string) => {
      if (moodTimeoutRef.current !== null) {
        window.clearTimeout(moodTimeoutRef.current);
      }
      moodTimeoutRef.current = window.setTimeout(() => {
        setMood((prev) =>
          prev === 'listening' || prev === 'speaking' ? prev : 'idle',
        );
        setActiveFoodEmoji(null);
        if (idleMessage) {
          setSpeechText(idleMessage);
        }
        moodTimeoutRef.current = null;
      }, delayMs);
    },
    [],
  );

  // Gentle real-time need decay so feeding & cleaning stay meaningful
  useEffect(() => {
    const interval = window.setInterval(() => {
      setHunger((prev) => clampStat(prev - 2));
      setCleanliness((prev) => clampStat(prev - 1));
    }, 12000);
    return () => window.clearInterval(interval);
  }, []);

  // Initialize Talking Tom voice engine
  useEffect(() => {
    const engine = new TalkingTomVoiceEngine({
      onMicLevel: (level) => {
        setMicLevel(level);
      },
      onMouthLevel: (level) => {
        setMouthLevel(level);
      },
      onSpeechStart: () => {
        setIsCapturingVoice(true);
        setMood('listening');
        setSpeechText('I hear you... keep talking!');
      },
      onRepeatStart: () => {
        setIsCapturingVoice(false);
        setMood('speaking');
        setSpeechText('Repeating your voice!');
      },
      onRepeatEnd: () => {
        setIsCapturingVoice(false);
        setCoins((prev) => prev + 5);
        setHappiness((prev) => clampStat(prev + 4));
        showReaction('+5 coins');
        setMood('idle');
        setSpeechText('Say something else — I am listening!');
      },
      onError: (reason) => {
        setMicStatus(reason);
        setMood('idle');
        setSpeechText(
          reason === 'unsupported'
            ? 'Microphone unavailable here. Type below for Tom to say!'
            : 'Microphone blocked. Allow mic access or type below!',
        );
      },
    });

    voiceEngineRef.current = engine;

    return () => {
      engine.stop();
      if (moodTimeoutRef.current !== null) {
        window.clearTimeout(moodTimeoutRef.current);
      }
    };
  }, [showReaction]);

  const toggleMicrophone = useCallback(async () => {
    const engine = voiceEngineRef.current;
    if (!engine) return;

    if (micStatus === 'ready') {
      engine.stop();
      setMicStatus('off');
      setIsCapturingVoice(false);
      setMood('idle');
      setSpeechText('Mic paused. Tap Talk anytime!');
      return;
    }

    setMicStatus('requesting');
    const ok = await engine.start();
    if (ok) {
      setMicStatus('ready');
      setMood('idle');
      setSpeechText('Listening! Speak clearly into your mic.');
    }
  }, [micStatus]);

  const handleFallbackSpeak = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      const text = fallbackPhrase.trim();
      if (!text) return;

      setFallbackPhrase('');
      setMood('speaking');
      setSpeechText(`"${text}"`);
      setMouthLevel(0.65);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = 1.65;
        utterance.rate = 1.15;
        utterance.onend = () => {
          setMouthLevel(0);
          setMood('idle');
          setCoins((prev) => prev + 5);
          showReaction('+5 coins');
        };
        utterance.onerror = () => {
          setMouthLevel(0);
          setMood('idle');
        };
        window.speechSynthesis.speak(utterance);
      } else {
        playMeowSound(soundEnabled);
        scheduleIdleReturn(1400);
        setMouthLevel(0);
      }
    },
    [fallbackPhrase, scheduleIdleReturn, showReaction, soundEnabled],
  );

  const handleFeedTom = useCallback(
    (food: FoodItem) => {
      if ((pantry[food.id] ?? 0) <= 0) {
        playErrorSound(soundEnabled);
        setSpeechText(`Out of ${food.name}! Buy more in the Shop.`);
        return;
      }

      setPantry((prev) => ({
        ...prev,
        [food.id]: Math.max(0, (prev[food.id] ?? 0) - 1),
      }));

      setHunger((prev) => clampStat(prev + food.hungerGain));
      setHappiness((prev) => clampStat(prev + food.happyGain));
      setCleanliness((prev) => clampStat(prev - food.messiness));

      setActiveFoodEmoji(food.emoji);
      setMood('eating');
      setSpeechText(`Yum! ${food.name} is delicious!`);
      showReaction(`+${food.hungerGain}% Full`);
      playEatSound(soundEnabled);

      scheduleIdleReturn(1400, 'Mmm, thank you! Got any more treats?');
    },
    [pantry, scheduleIdleReturn, showReaction, soundEnabled],
  );

  const handleCleanTom = useCallback(() => {
    const wasDirty = cleanliness < 90;
    setCleanliness(100);
    setHappiness((prev) => clampStat(prev + 12));
    setMood('cleaning');
    setSpeechText('Scrub-a-dub! Sparkling clean!');
    playBubbleWashSound(soundEnabled);

    if (wasDirty) {
      setCoins((prev) => prev + 10);
      showReaction('100% Clean · +10 coins');
    } else {
      showReaction('Sparkling Clean!');
    }

    scheduleIdleReturn(1600, 'So fresh and clean!');
  }, [cleanliness, scheduleIdleReturn, showReaction, soundEnabled]);

  const handleBuyFood = useCallback(
    (food: FoodItem) => {
      if (coins < food.price) {
        playErrorSound(soundEnabled);
        setSpeechText('Not enough coins! Talk, pet, or clean Tom to earn coins.');
        return;
      }

      setCoins((prev) => prev - food.price);
      setPantry((prev) => ({
        ...prev,
        [food.id]: (prev[food.id] ?? 0) + 1,
      }));
      playCoinBuySound(soundEnabled);
      showReaction(`Bought ${food.emoji} ${food.name}`);
      setSpeechText(`Bought ${food.name}! Tap it in Pantry to feed me.`);
    },
    [coins, showReaction, soundEnabled],
  );

  const handlePetHead = useCallback(() => {
    playPurrSound(soundEnabled);
    setHappiness((prev) => clampStat(prev + 8));
    setCoins((prev) => prev + 5);
    setMood('happy');
    setSpeechText('Purrrr... I love head scratches!');
    showReaction('+5 coins');
    scheduleIdleReturn(1300);
  }, [scheduleIdleReturn, showReaction, soundEnabled]);

  const handleTickleBelly = useCallback(() => {
    playMeowSound(soundEnabled);
    setHappiness((prev) => clampStat(prev + 6));
    setCoins((prev) => prev + 3);
    setMood('happy');
    setSpeechText('Hehe! That tickles!');
    showReaction('+3 coins');
    scheduleIdleReturn(1200);
  }, [scheduleIdleReturn, showReaction, soundEnabled]);

  const totalPantryCount = useMemo(
    () => Object.values(pantry).reduce((acc, qty) => acc + qty, 0),
    [pantry],
  );

  return (
    <div className="min-h-screen w-full bg-[#faf7f2] px-4 py-5 text-[#1f1b16] sm:px-6 sm:py-6">
      <div className="mx-auto max-w-5xl">
        {/* Top Bar */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#e5dfd4] pb-4">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#1f1b16] sm:text-3xl">
              Talking Tom
            </h1>
            <span className="text-xs font-medium text-[#6e6456]">
              Voice repeat · Feed · Wash · Shop
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-1.5 text-sm font-semibold text-[#1f1b16]"
              aria-label={`${coins} coins`}
            >
              <Coins className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span className="font-mono text-base tabular-nums">{coins}</span>
              <span className="text-xs font-normal text-[#6e6456]">coins</span>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Mute game sounds' : 'Enable game sounds'}
              title={soundEnabled ? 'Mute sounds' : 'Unmute sounds'}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#dfd8ca] bg-white text-[#4b4339] transition-colors hover:bg-[#f2ede3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Main 2-Column Interactive Layout */}
        <main className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Tom Stage & Voice Repeat Controls */}
          <section
            aria-label="Talking Tom stage"
            className="flex flex-col gap-4 lg:col-span-6"
          >
            <TomCharacter
              mood={mood}
              cleanliness={cleanliness}
              hunger={hunger}
              mouthLevel={mouthLevel}
              micLevel={micLevel}
              speechText={speechText}
              activeFoodEmoji={activeFoodEmoji}
              reactionBadge={reactionBadge}
              onPetHead={handlePetHead}
              onTickleBelly={handleTickleBelly}
            />

            {/* Voice Listening & Repeat Card */}
            <div className="rounded-2xl border border-[#e5dfd4] bg-white p-4 shadow-[0_2px_10px_rgba(31,27,22,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  disabled={micStatus === 'requesting'}
                  className={`inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 ${
                    micStatus === 'ready'
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-orange-600 text-white hover:bg-orange-700'
                  }`}
                >
                  {micStatus === 'ready' ? (
                    <>
                      <Mic className="h-4 w-4" />
                      <span>
                        {isCapturingVoice
                          ? 'Listening to you...'
                          : 'Voice Repeat On (Tap to Pause)'}
                      </span>
                    </>
                  ) : (
                    <>
                      <MicOff className="h-4 w-4" />
                      <span>
                        {micStatus === 'requesting'
                          ? 'Starting Mic...'
                          : 'Talk to Tom'}
                      </span>
                    </>
                  )}
                </button>

                {isCapturingVoice && (
                  <button
                    type="button"
                    onClick={() => voiceEngineRef.current?.flushAndRepeat()}
                    className="inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border border-[#dfd8ca] bg-[#faf7f2] px-4 text-sm font-semibold text-[#1f1b16] transition-colors hover:bg-[#efe9dc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    Repeat Now
                  </button>
                )}
              </div>

              {/* Live Mic Level Bar when Listening */}
              {micStatus === 'ready' && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-xs font-medium text-[#6e6456]">
                    Voice level
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#efe9dc]">
                    <div
                      className="h-full rounded-full bg-orange-500 transition-[width] duration-75"
                      style={{width: `${Math.round(micLevel * 100)}%`}}
                    />
                  </div>
                </div>
              )}

              {/* Quick Text-to-Cat-Voice fallback if mic isn't used */}
              {(micStatus === 'denied' || micStatus === 'unsupported') && (
                <form
                  onSubmit={handleFallbackSpeak}
                  className="mt-3 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={fallbackPhrase}
                    onChange={(e) => setFallbackPhrase(e.target.value)}
                    placeholder="Type something for Tom to repeat..."
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#dfd8ca] bg-[#faf7f2] px-3 text-sm text-[#1f1b16] placeholder:text-[#8d8272] focus:border-orange-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[#1f1b16] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#383129]"
                  >
                    Say It
                  </button>
                </form>
              )}
            </div>
          </section>

          {/* Right Column: Needs, Clean Button, Food Pantry & Shop */}
          <section
            aria-label="Cat care and food shop"
            className="flex flex-col gap-4 lg:col-span-6"
          >
            {/* Needs Meters + Clean / Pet Actions */}
            <div className="rounded-2xl border border-[#e5dfd4] bg-white p-5 shadow-[0_2px_10px_rgba(31,27,22,0.04)]">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <div className="flex items-baseline justify-between text-xs font-medium text-[#6e6456]">
                    <span>Hunger</span>
                    <span className="font-mono font-semibold tabular-nums text-[#1f1b16]">
                      {hunger}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#efe9dc]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        hunger < 30 ? 'bg-red-500' : 'bg-orange-500'
                      }`}
                      style={{width: `${hunger}%`}}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between text-xs font-medium text-[#6e6456]">
                    <span>Clean</span>
                    <span className="font-mono font-semibold tabular-nums text-[#1f1b16]">
                      {cleanliness}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#efe9dc]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        cleanliness < 40 ? 'bg-amber-600' : 'bg-sky-500'
                      }`}
                      style={{width: `${cleanliness}%`}}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between text-xs font-medium text-[#6e6456]">
                    <span>Happy</span>
                    <span className="font-mono font-semibold tabular-nums text-[#1f1b16]">
                      {happiness}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#efe9dc]">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{width: `${happiness}%`}}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleCleanTom}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-900 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <Droplets className="h-4 w-4 text-sky-600" />
                  <span>Clean Tom</span>
                </button>

                <button
                  type="button"
                  onClick={handlePetHead}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-900 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <Heart className="h-4 w-4 text-rose-600" />
                  <span>Pet (+5 coins)</span>
                </button>
              </div>
            </div>

            {/* Pantry & Food Shop Card */}
            <div className="rounded-2xl border border-[#e5dfd4] bg-white p-5 shadow-[0_2px_10px_rgba(31,27,22,0.04)]">
              <div className="flex items-center justify-between gap-3 border-b border-[#efebe2] pb-3.5">
                <div className="flex items-center gap-1 rounded-xl bg-[#f3efe6] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('pantry')}
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      activeTab === 'pantry'
                        ? 'bg-white text-[#1f1b16] shadow-sm'
                        : 'text-[#6e6456] hover:text-[#1f1b16]'
                    }`}
                  >
                    <Utensils className="h-3.5 w-3.5" />
                    <span>Feed Pantry ({totalPantryCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('shop')}
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      activeTab === 'shop'
                        ? 'bg-white text-[#1f1b16] shadow-sm'
                        : 'text-[#6e6456] hover:text-[#1f1b16]'
                    }`}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>Buy Food</span>
                  </button>
                </div>
              </div>

              {activeTab === 'pantry' ? (
                <div className="mt-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {FOOD_CATALOG.map((food) => {
                      const count = pantry[food.id] ?? 0;
                      return (
                        <button
                          key={food.id}
                          type="button"
                          onClick={() =>
                            count > 0
                              ? handleFeedTom(food)
                              : setActiveTab('shop')
                          }
                          className={`flex min-h-[104px] cursor-pointer flex-col items-center justify-between rounded-xl border p-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                            count > 0
                              ? 'border-[#e5dfd4] bg-[#faf7f2] hover:border-orange-300 hover:bg-orange-50/60'
                              : 'border-dashed border-[#dfd8ca] bg-white opacity-75 hover:opacity-100'
                          }`}
                        >
                          <span className="text-3xl leading-none" aria-hidden="true">
                            {food.emoji}
                          </span>
                          <div className="mt-2">
                            <div className="text-xs font-semibold text-[#1f1b16]">
                              {food.name}
                            </div>
                            <div className="mt-0.5 font-mono text-xs tabular-nums text-[#6e6456]">
                              {count > 0 ? `Qty ${count} · Tap to feed` : 'Empty · Buy'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[#efebe2]">
                  {FOOD_CATALOG.map((food) => {
                    const owned = pantry[food.id] ?? 0;
                    const canAfford = coins >= food.price;

                    return (
                      <div
                        key={food.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-2xl" aria-hidden="true">
                            {food.emoji}
                          </span>
                          <div>
                            <div className="text-sm font-semibold text-[#1f1b16]">
                              {food.name}
                            </div>
                            <div className="text-xs text-[#6e6456]">
                              +{food.hungerGain}% Hunger · +{food.happyGain}% Happy
                              <span className="mx-1.5" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono tabular-nums">
                                Owned {owned}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuyFood(food)}
                          className="inline-flex h-9 min-w-[82px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#1f1b16] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#383129] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:cursor-not-allowed disabled:bg-[#dcd5c9] disabled:text-[#7c7264]"
                        >
                          <Coins className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                          <span className="font-mono tabular-nums">
                            {food.price}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
