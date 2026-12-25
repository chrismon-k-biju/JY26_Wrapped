/**
 * AmbientSoundtrack
 * Plays the organization's ambient MP3 soundtrack continuously with
 * smooth fade-in / fade-out and clean browser autoplay handling.
 */
(function (global) {
  "use strict";

  const TRACK_FILE =
    "Spiritual Peace and Happiness \u2013 Calm Energy, Pure Love, Deep Peace Lenzspot.mp3";
  const TARGET_VOLUME = 0.5;

  class AmbientSoundtrack {
    constructor() {
      this.audio = new global.Audio(encodeURI(TRACK_FILE));
      this.audio.loop = true;
      this.audio.preload = "auto";
      this.audio.volume = 0;

      this.isPlaying = false;
      this.fadeRaf = null;
      this.listeners = new Set();

      this.audio.addEventListener("ended", () => {
        if (!this.audio.loop) {
          this.isPlaying = false;
          this.emitState(false);
        }
      });
    }

    onStateChange(callback) {
      if (typeof callback === "function") {
        this.listeners.add(callback);
      }
    }

    emitState(playing) {
      this.listeners.forEach((cb) => {
        try {
          cb(playing);
        } catch (_err) {
          // ignore listener error
        }
      });
    }

    cancelFade() {
      if (this.fadeRaf) {
        global.cancelAnimationFrame(this.fadeRaf);
        this.fadeRaf = null;
      }
    }

    fadeVolume(target, durationMs, onComplete) {
      this.cancelFade();
      const startVol = this.audio.volume;
      const startTime = global.performance.now();

      const step = (now) => {
        const progress = Math.min((now - startTime) / Math.max(durationMs, 1), 1);
        const eased = 1 - Math.pow(1 - progress, 2);
        this.audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));

        if (progress < 1) {
          this.fadeRaf = global.requestAnimationFrame(step);
        } else {
          this.fadeRaf = null;
          if (typeof onComplete === "function") onComplete();
        }
      };

      this.fadeRaf = global.requestAnimationFrame(step);
    }

    start() {
      if (this.isPlaying && !this.audio.paused) {
        return Promise.resolve(true);
      }

      this.cancelFade();
      const playPromise = this.audio.play();

      if (playPromise && typeof playPromise.then === "function") {
        return playPromise
          .then(() => {
            this.isPlaying = true;
            this.fadeVolume(TARGET_VOLUME, 1400);
            this.emitState(true);
            return true;
          })
          .catch(() => {
            this.isPlaying = false;
            this.emitState(false);
            return false;
          });
      }

      this.isPlaying = true;
      this.fadeVolume(TARGET_VOLUME, 1400);
      this.emitState(true);
      return Promise.resolve(true);
    }

    stop() {
      if (!this.isPlaying && this.audio.paused) {
        return false;
      }

      this.isPlaying = false;
      this.emitState(false);
      this.fadeVolume(0, 650, () => {
        if (!this.isPlaying) {
          this.audio.pause();
        }
      });
      return false;
    }

    toggle() {
      if (this.isPlaying) {
        this.stop();
        return Promise.resolve(false);
      }
      return this.start();
    }
  }

  global.AmbientSoundtrack = AmbientSoundtrack;
})(window);
