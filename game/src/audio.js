// Every sound the game makes is synthesized with WebAudio: no audio files, no
// network, just oscillators and filtered noise. Created on the first gesture,
// so a browser never hears a sound it did not ask for.
let context = null;
let master = null;
let muted = false;
let rainNode = null;

function ensure() {
  if (context) {
    if (context.state === 'suspended') void context.resume();
    return true;
  }
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ensure()) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur, vol, filterFreq) {
  if (!ensure()) return;
  const now = context.currentTime;
  const length = Math.max(1, Math.floor(context.sampleRate * dur));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = context.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(now);
}

export const sfx = {
  unlock() {
    ensure();
  },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  },
  chop() {
    noise(0.09, 0.5, 900);
    tone(140, 0.08, 'triangle', 0.25, 70);
  },
  pickup() {
    tone(660, 0.09, 'sine', 0.3, 990);
  },
  craft() {
    tone(392, 0.12, 'triangle', 0.3);
    setTimeout(() => tone(523, 0.16, 'triangle', 0.3), 90);
  },
  eat() {
    tone(520, 0.07, 'sine', 0.25, 760);
  },
  hurt() {
    tone(180, 0.25, 'sawtooth', 0.3, 60);
    noise(0.15, 0.3, 500);
  },
  wolfDown() {
    tone(320, 0.3, 'sawtooth', 0.25, 50);
  },
  howl() {
    tone(420, 0.9, 'sine', 0.12, 640);
    setTimeout(() => tone(640, 0.7, 'sine', 0.08, 380), 250);
  },
  gameOver() {
    tone(220, 0.5, 'triangle', 0.3, 110);
    setTimeout(() => tone(165, 0.8, 'triangle', 0.3, 82), 400);
  },
  dayBreak() {
    tone(523, 0.2, 'sine', 0.2);
    setTimeout(() => tone(659, 0.25, 'sine', 0.2), 160);
  },
  setRain(on) {
    if (!ensure()) return;
    if (on && !rainNode) {
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      const gain = context.createGain();
      gain.gain.value = 0.05;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start();
      rainNode = { source, gain };
    } else if (!on && rainNode) {
      rainNode.source.stop();
      rainNode = null;
    }
  },
};
