// Sound, made with the Web Audio API and nothing else: every effect and the
// little music loop are oscillators and noise, so the game ships no audio
// files and plays offline. Created on the first user gesture (browsers block
// audio before one); M toggles mute.

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;

  /** A cheerful little loop in C major, plucked bass and a bright lead. */
  const BASS = [130.81, 130.81, 174.61, 196.0, 130.81, 130.81, 196.0, 164.81];
  const LEAD = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 783.99, 1046.5];

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (context === null || muted) return;
    const t = context.currentTime + (when || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.3, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise(dur, vol, freq) {
    if (context === null || muted) return;
    const t = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq || 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol || 0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t);
    source.stop(t + dur);
  }

  /** The gobble: a quick run of low blips that wobble down, like a turkey. */
  function gobble() {
    if (context === null || muted) return;
    for (let index = 0; index < 5; index += 1) {
      tone(320 - index * 28, 0.09, 'square', 0.16, index * 0.085, 190 - index * 18);
    }
  }

  function startMusic() {
    if (context === null || musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const bar = step % 8;
      const t = context.currentTime;
      const bass = context.createOscillator();
      const bassGain = context.createGain();
      bass.type = 'triangle';
      bass.frequency.value = BASS[bar];
      bassGain.gain.setValueAtTime(0.0001, t);
      bassGain.gain.linearRampToValueAtTime(0.5, t + 0.02);
      bassGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      bass.connect(bassGain);
      bassGain.connect(musicGain);
      bass.start(t);
      bass.stop(t + 0.45);
      if (bar % 2 === 0) {
        const lead = context.createOscillator();
        const leadGain = context.createGain();
        lead.type = 'sine';
        lead.frequency.value = LEAD[bar];
        leadGain.gain.setValueAtTime(0.0001, t);
        leadGain.gain.linearRampToValueAtTime(0.22, t + 0.02);
        leadGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        lead.connect(leadGain);
        leadGain.connect(musicGain);
        lead.start(t);
        lead.stop(t + 0.32);
      }
      step += 1;
    }, 240);
  }

  return {
    /** Call on the first gesture so audio is allowed; also starts the music. */
    unlock() {
      if (!ensure()) return;
      if (context.state === 'suspended') context.resume().catch(() => {});
      startMusic();
    },
    setMuted(value) {
      muted = value;
      if (master !== null) master.gain.value = value ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone(420, 0.14, 'square', 0.16, 0, 760);
    },
    dash() {
      noise(0.28, 0.2, 2600);
      tone(300, 0.22, 'sawtooth', 0.08, 0, 620);
    },
    corn() {
      tone(880, 0.09, 'sine', 0.22);
      tone(1318, 0.12, 'sine', 0.18, 0.07);
    },
    feather() {
      tone(1046, 0.08, 'sine', 0.2);
      tone(1318, 0.08, 'sine', 0.2, 0.06);
      tone(1568, 0.14, 'sine', 0.2, 0.12);
    },
    pie() {
      tone(523, 0.1, 'triangle', 0.22);
      tone(659, 0.1, 'triangle', 0.22, 0.09);
      tone(784, 0.16, 'triangle', 0.22, 0.18);
    },
    hit() {
      tone(160, 0.25, 'sine', 0.4, 0, 55);
      noise(0.18, 0.3, 500);
    },
    farmerNear() {
      tone(220, 0.12, 'square', 0.14, 0, 180);
      tone(220, 0.12, 'square', 0.14, 0.16, 180);
    },
    stage() {
      tone(392, 0.1, 'triangle', 0.2);
      tone(523, 0.1, 'triangle', 0.2, 0.09);
      tone(659, 0.18, 'triangle', 0.2, 0.18);
    },
    gobble,
    caught() {
      tone(392, 0.22, 'sawtooth', 0.16);
      tone(330, 0.22, 'sawtooth', 0.16, 0.2);
      tone(262, 0.4, 'sawtooth', 0.16, 0.4);
    },
    escaped() {
      tone(523, 0.14, 'triangle', 0.24);
      tone(659, 0.14, 'triangle', 0.24, 0.12);
      tone(784, 0.14, 'triangle', 0.24, 0.24);
      tone(1046, 0.3, 'triangle', 0.24, 0.36);
      gobble();
    },
  };
}
