/**
 * AmbientSoundtrack
 * Synthesizes a warm, reverent ambient pad + gentle felt chime reflections
 * in D major using the Web Audio API — zero external assets required.
 */
(function (global) {
  "use strict";

  // Frequencies (Hz) for lush contemplative chord progressions in D Major
  const CHORDS = [
    // Dmaj9: D3, A3, E4, F#4
    [146.83, 220.0, 329.63, 369.99],
    // Bm9: B2, F#3, D4, C#4
    [123.47, 185.0, 293.66, 277.18],
    // Gmaj9: G2, D3, A3, B3
    [98.0, 146.83, 220.0, 246.94],
    // A6add9: A2, E3, B3, F#4
    [110.0, 164.81, 246.94, 369.99],
  ];

  // Gentle pentatonic bell/felt-piano tones (D4, E4, F#4, A4, B4, D5, E5)
  const BELL_NOTES = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25];

  class AmbientSoundtrack {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.padFilter = null;
      this.delayNode = null;
      this.isPlaying = false;
      this.chordIndex = 0;
      this.chordTimer = null;
      this.bellTimer = null;
      this.activeNodes = new Set();
    }

    initContext() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      // Master output with gentle fade envelope
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Warm low-pass filter to keep everything velvety and non-fatiguing
      this.padFilter = this.ctx.createBiquadFilter();
      this.padFilter.type = "lowpass";
      this.padFilter.frequency.setValueAtTime(1150, this.ctx.currentTime);
      this.padFilter.Q.setValueAtTime(0.6, this.ctx.currentTime);

      // Cathedral-like soft stereo feedback delay
      const delay = this.ctx.createDelay(2.0);
      delay.delayTime.setValueAtTime(0.48, this.ctx.currentTime);

      const feedback = this.ctx.createGain();
      feedback.gain.setValueAtTime(0.36, this.ctx.currentTime);

      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = "lowpass";
      delayFilter.frequency.setValueAtTime(1400, this.ctx.currentTime);

      const wetGain = this.ctx.createGain();
      wetGain.gain.setValueAtTime(0.32, this.ctx.currentTime);

      this.padFilter.connect(this.masterGain);
      this.padFilter.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(wetGain);
      wetGain.connect(this.masterGain);

      this.delayNode = delay;
    }

    start() {
      this.initContext();
      if (!this.ctx) return false;

      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }

      if (this.isPlaying) return true;
      this.isPlaying = true;

      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.28, now + 2.2);

      // Play initial warm pad chord immediately
      this.triggerChord();
      this.chordTimer = global.setInterval(() => {
        if (this.isPlaying) this.triggerChord();
      }, 6400);

      // Schedule gentle sporadic felt chimes
      this.scheduleNextBell(1800);

      return true;
    }

    stop() {
      if (!this.ctx || !this.isPlaying) return false;
      this.isPlaying = false;

      if (this.chordTimer) {
        global.clearInterval(this.chordTimer);
        this.chordTimer = null;
      }
      if (this.bellTimer) {
        global.clearTimeout(this.bellTimer);
        this.bellTimer = null;
      }

      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

      return false;
    }

    toggle() {
      return this.isPlaying ? this.stop() : this.start();
    }

    triggerChord() {
      if (!this.ctx || !this.isPlaying) return;

      const chord = CHORDS[this.chordIndex % CHORDS.length];
      this.chordIndex += 1;

      const now = this.ctx.currentTime;
      const duration = 7.4;

      chord.forEach((freq, idx) => {
        // Two gently detuned oscillators per note for organic warmth
        [-4.5, 4.5].forEach((detuneCents) => {
          const osc = this.ctx.createOscillator();
          const noteGain = this.ctx.createGain();

          osc.type = idx === 0 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, now);
          osc.detune.setValueAtTime(detuneCents, now);

          const peak = idx === 0 ? 0.11 : 0.055;
          noteGain.gain.setValueAtTime(0.0001, now);
          noteGain.gain.linearRampToValueAtTime(peak, now + 2.4);
          noteGain.gain.setValueAtTime(peak, now + duration - 2.6);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

          osc.connect(noteGain);
          noteGain.connect(this.padFilter);

          osc.start(now);
          osc.stop(now + duration + 0.1);

          this.activeNodes.add(osc);
          osc.onended = () => {
            this.activeNodes.delete(osc);
            osc.disconnect();
            noteGain.disconnect();
          };
        });
      });
    }

    scheduleNextBell(delayMs) {
      this.bellTimer = global.setTimeout(() => {
        if (!this.isPlaying) return;
        this.triggerBellNote();
        const nextDelay = 2600 + Math.random() * 3400;
        this.scheduleNextBell(nextDelay);
      }, delayMs);
    }

    triggerBellNote() {
      if (!this.ctx || !this.isPlaying) return;

      const now = this.ctx.currentTime;
      const freq = BELL_NOTES[Math.floor(Math.random() * BELL_NOTES.length)];

      const osc = this.ctx.createOscillator();
      const harmonic = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(freq * 2, now);

      const harmonicGain = this.ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.18, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);

      osc.connect(gain);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(this.padFilter);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + 4.3);
      harmonic.stop(now + 4.3);

      osc.onended = () => {
        osc.disconnect();
        harmonic.disconnect();
        harmonicGain.disconnect();
        gain.disconnect();
      };
    }
  }

  global.AmbientSoundtrack = AmbientSoundtrack;
})(window);

