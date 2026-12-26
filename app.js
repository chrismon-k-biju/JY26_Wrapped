/**
 * Jesus Youth AJCE — 2026 in Reflection
 * Interactive Story Engine, Sound Synchronization & Light Particle Canvas
 */
(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Trigger choreographed cover entrance after initial paint
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      document.body.classList.add("is-loaded");
    });
  });

  /* ========================================================================
     1. Ambient Audio Synchronization (Starts from Opening Slide)
     ======================================================================== */
  const soundtrack = new window.AmbientSoundtrack();
  let userExplicitlyMuted = false;

  const soundPill = document.getElementById("sound-pill");
  const soundPillLabel = soundPill ? soundPill.querySelector(".sound-pill-label") : null;
  const audioCue = document.getElementById("audio-cue");
  const audioCueText = audioCue ? audioCue.querySelector(".audio-cue-text") : null;

  function updateAudioUI(playing) {
    if (soundPill) {
      soundPill.classList.toggle("is-playing", playing);
      soundPill.setAttribute("aria-pressed", String(playing));
      if (soundPillLabel) {
        soundPillLabel.textContent = playing ? "Ambient On" : "Sound Off";
      }
    }

    if (audioCue) {
      audioCue.classList.toggle("is-playing", playing);
      audioCue.setAttribute("aria-pressed", String(playing));
      if (audioCueText) {
        audioCueText.textContent = playing
          ? "Ambient music playing · Tap to mute"
          : "Turn on sound for ambient music";
      }
    }
  }

  soundtrack.onStateChange(updateAudioUI);

  function handleAudioToggle() {
    if (soundtrack.isPlaying) {
      userExplicitlyMuted = true;
      soundtrack.stop();
    } else {
      userExplicitlyMuted = false;
      soundtrack.start();
    }
  }

  if (soundPill) {
    soundPill.addEventListener("click", handleAudioToggle);
  }
  if (audioCue) {
    audioCue.addEventListener("click", handleAudioToggle);
  }

  // Attempt immediate autoplay from Slide 1; if blocked by browser policy,
  // seamlessly unlock on the very first user tap, click, or keypress.
  function removeUnlockListeners() {
    document.removeEventListener("pointerdown", unlockOnFirstGesture, true);
    document.removeEventListener("keydown", unlockOnFirstGesture, true);
  }

  function unlockOnFirstGesture(event) {
    if (userExplicitlyMuted || soundtrack.isPlaying) {
      removeUnlockListeners();
      return;
    }
    if (event.target && event.target.closest && event.target.closest("#sound-pill, #audio-cue")) {
      removeUnlockListeners();
      return;
    }
    soundtrack.start().then((started) => {
      if (started) {
        removeUnlockListeners();
      }
    });
  }

  soundtrack.start().then((started) => {
    if (!started && !userExplicitlyMuted) {
      document.addEventListener("pointerdown", unlockOnFirstGesture, true);
      document.addEventListener("keydown", unlockOnFirstGesture, true);
    }
  });

  // Gently pause site ambient music when user opens an external song/video
  document.querySelectorAll("[data-pause-ambient]").forEach((el) => {
    el.addEventListener("click", () => {
      if (soundtrack.isPlaying) {
        soundtrack.stop();
        userExplicitlyMuted = true;
      }
    });
  });

  /* ========================================================================
     2. Story Slide Controller (Ready for Multi-Slide Expansion)
     ======================================================================== */
  const slides = Array.from(document.querySelectorAll(".slide"));
  const progressSegments = Array.from(document.querySelectorAll(".progress-segment"));
  const beginBtn = document.getElementById("begin-btn");
  const navButtons = Array.from(document.querySelectorAll("[data-nav]"));

  let currentSlideIndex = 0;
  let isLightboxOpen = false;
  let isReplayModalOpen = false;
  document.body.dataset.activeSlide = "0";

  /* ========================================================================
     2a. Instagram Story–Style Auto-Advance & Live Progress Timer
     ======================================================================== */
  const storyPlayPill = document.getElementById("story-play-pill");
  const storyPlayLabel = storyPlayPill ? storyPlayPill.querySelector(".story-play-label") : null;

  let isStoryPausedByUser = prefersReducedMotion;
  let isStoryHeld = false;
  let storyElapsedMs = 0;
  let storyLastFrameAt = window.performance.now();
  let holdStartAt = 0;
  let holdWasLongPress = false;

  function getSlideDurationMs(slideIdx) {
    const slideEl = slides[slideIdx];
    if (!slideEl) return 8500;
    // Short cover / intro / stat / album transition slides
    if (slideIdx === 0 || slideIdx === 1 || slideIdx === 2 || slideIdx === 4) {
      return 6500;
    }
    const thumbCount = slideEl.querySelectorAll("[data-gallery-thumb]").length;
    if (thumbCount >= 6) return 12000;
    if (thumbCount >= 2) return 10000;
    return 8500;
  }

  function isStoryEffectivelyPaused() {
    return (
      isStoryPausedByUser ||
      isStoryHeld ||
      isLightboxOpen ||
      isReplayModalOpen ||
      document.hidden ||
      currentSlideIndex >= slides.length - 1
    );
  }

  function updateStoryPlayUI() {
    if (!storyPlayPill) return;
    const paused = isStoryPausedByUser;
    storyPlayPill.classList.toggle("is-paused", paused);
    storyPlayPill.classList.toggle("is-running", !paused);
    storyPlayPill.setAttribute("aria-pressed", String(paused));
    storyPlayPill.setAttribute(
      "aria-label",
      paused ? "Resume auto-advancing story" : "Pause auto-advancing story"
    );
    if (storyPlayLabel) {
      storyPlayLabel.textContent = paused ? "Paused" : "Playing";
    }
  }

  function setActiveSegmentProgress(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const seg = progressSegments[currentSlideIndex];
    if (!seg) return;
    const fill = seg.querySelector(".progress-fill");
    if (fill) {
      fill.style.setProperty("--story-progress", clamped.toFixed(4));
    }
  }

  function resetStoryTimer() {
    storyElapsedMs = 0;
    storyLastFrameAt = window.performance.now();
    progressSegments.forEach((seg, idx) => {
      const fill = seg.querySelector(".progress-fill");
      if (!fill) return;
      if (idx < currentSlideIndex) {
        fill.style.setProperty("--story-progress", "1");
      } else if (idx === currentSlideIndex) {
        fill.style.setProperty(
          "--story-progress",
          currentSlideIndex >= slides.length - 1 || prefersReducedMotion ? "1" : "0"
        );
      } else {
        fill.style.setProperty("--story-progress", "0");
      }
    });
  }

  if (storyPlayPill) {
    storyPlayPill.addEventListener("click", () => {
      isStoryPausedByUser = !isStoryPausedByUser;
      storyLastFrameAt = window.performance.now();
      updateStoryPlayUI();
    });
  }

  document.addEventListener("visibilitychange", () => {
    storyLastFrameAt = window.performance.now();
  });

  function tickStoryProgress(now) {
    const dt = Math.min(now - storyLastFrameAt, 250);
    storyLastFrameAt = now;

    if (!isStoryEffectivelyPaused()) {
      const duration = getSlideDurationMs(currentSlideIndex);
      storyElapsedMs += dt;
      const ratio = storyElapsedMs / duration;
      if (ratio >= 1) {
        setActiveSegmentProgress(1);
        goToSlide(currentSlideIndex + 1);
      } else {
        setActiveSegmentProgress(ratio);
      }
    }

    window.requestAnimationFrame(tickStoryProgress);
  }

  updateStoryPlayUI();
  resetStoryTimer();
  window.requestAnimationFrame(tickStoryProgress);

  function animateCounters(slideEl) {
    if (!slideEl) return;
    const counters = slideEl.querySelectorAll("[data-count-to]");
    counters.forEach((el) => {
      const target = Number(el.getAttribute("data-count-to")) || 0;
      const suffix = el.getAttribute("data-count-suffix") || "";
      if (prefersReducedMotion || target <= 0) {
        el.textContent = `${target.toLocaleString()}${suffix}`;
        return;
      }

      const duration = 1150;
      const startTime = window.performance.now();
      el.textContent = `0${suffix}`;

      function step(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = Math.round(eased * target);
        el.textContent = `${value.toLocaleString()}${suffix}`;
        if (progress < 1) {
          window.requestAnimationFrame(step);
        }
      }

      window.requestAnimationFrame(step);
    });
  }

  function goToSlide(targetIndex) {
    if (targetIndex < 0 || targetIndex >= slides.length || targetIndex === currentSlideIndex) {
      return;
    }

    const previousSlide = slides[currentSlideIndex];
    const nextSlide = slides[targetIndex];
    const movingForward = targetIndex > currentSlideIndex;

    previousSlide.classList.remove("is-active");
    if (movingForward) {
      previousSlide.classList.add("is-exiting-up");
    }
    previousSlide.setAttribute("aria-hidden", "true");

    // Clean up exit direction class after transition completes
    window.setTimeout(() => {
      previousSlide.classList.remove("is-exiting-up");
    }, 820);

    // Reset internal scroll position on scrollable chapter slides
    const scrollBox = nextSlide.querySelector(".slide-scroll");
    if (scrollBox) {
      scrollBox.scrollTop = 0;
    }

    nextSlide.classList.remove("is-exiting-up");
    nextSlide.classList.add("is-active");
    nextSlide.setAttribute("aria-hidden", "false");

    currentSlideIndex = targetIndex;
    document.body.dataset.activeSlide = String(currentSlideIndex);
    animateCounters(nextSlide);

    // Update top Wrapped progress segments
    progressSegments.forEach((seg, idx) => {
      seg.classList.toggle("is-complete", idx < currentSlideIndex);
      seg.classList.toggle("is-active", idx === currentSlideIndex);
      seg.setAttribute("aria-selected", String(idx === currentSlideIndex));
    });

    resetStoryTimer();
  }

  if (beginBtn) {
    beginBtn.addEventListener("click", () => {
      // Gently start ambient music on journey start unless user explicitly muted it
      if (!soundtrack.isPlaying && !userExplicitlyMuted) {
        soundtrack.start();
      }
      goToSlide(1);
    });
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const direction = btn.getAttribute("data-nav");
      if (direction === "next") {
        goToSlide(currentSlideIndex + 1);
      } else if (direction === "prev") {
        goToSlide(currentSlideIndex - 1);
      }
    });
  });

  document.querySelectorAll("[data-slide-target]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const target = Number(trigger.getAttribute("data-slide-target"));
      if (!Number.isNaN(target)) {
        goToSlide(target);
      }
    });
  });

  /* ========================================================================
     2b. Inline Spotlight Photo Switcher (e.g., Hearth '26 3-Photo Stage)
     ======================================================================== */
  const galleries = Array.from(document.querySelectorAll("[data-gallery]"));

  galleries.forEach((gallery) => {
    const stage = gallery.querySelector("[data-gallery-stage]");
    const stageImg = stage ? stage.querySelector("img") : null;
    const counter = gallery.querySelector("[data-gallery-counter]");
    const prevBtn = gallery.querySelector("[data-gallery-prev]");
    const nextBtn = gallery.querySelector("[data-gallery-next]");
    const thumbs = Array.from(gallery.querySelectorAll("[data-gallery-thumb]"));

    if (!stage || !stageImg || !thumbs.length) return;

    let activeIdx = 0;

    function selectThumb(idx, shouldScroll) {
      resetStoryTimer();
      activeIdx = (idx + thumbs.length) % thumbs.length;
      const thumb = thumbs[activeIdx];
      const src = thumb.getAttribute("data-src") || "";
      const pos = thumb.getAttribute("data-pos") || "50% 50%";
      const fit = thumb.getAttribute("data-fit") || "cover";
      const alt = thumb.getAttribute("data-alt") || "";
      const caption = thumb.getAttribute("data-caption") || "";

      thumbs.forEach((t, tIdx) => {
        const active = tIdx === activeIdx;
        t.classList.toggle("is-selected", active);
        t.setAttribute("aria-selected", String(active));
      });

      if (shouldScroll && typeof thumb.scrollIntoView === "function") {
        thumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }

      stage.classList.add("is-swapping");
      window.setTimeout(() => {
        stageImg.src = src;
        stageImg.alt = alt;
        stageImg.style.objectPosition = pos;
        stageImg.style.objectFit = fit;
        stage.setAttribute("data-lightbox-src", src);
        stage.setAttribute("data-lightbox-caption", caption);
        if (counter) {
          counter.textContent = `${activeIdx + 1} / ${thumbs.length} · Expand ↗`;
        }
        stage.classList.remove("is-swapping");
      }, 140);
    }

    thumbs.forEach((thumb, idx) => {
      thumb.addEventListener("click", () => selectThumb(idx, true));
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", () => selectThumb(activeIdx - 1, true));
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => selectThumb(activeIdx + 1, true));
    }
  });

  /* ========================================================================
     2c. Full-Screen Photo Lightbox (Scoped Strictly to Active Slide)
     ======================================================================== */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");

  let activeLightboxItems = [];
  let lightboxIndex = 0;

  function collectSlidePhotos(slideEl) {
    if (!slideEl) return [];
    const items = [];
    const seen = new Set();

    const addItem = (src, alt, caption) => {
      if (!src || seen.has(src)) return;
      seen.add(src);
      items.push({ src, alt, caption });
    };

    // Multi-photo gallery slide: preserve exact thumbnail order (01, 02, 03...)
    const thumbs = Array.from(slideEl.querySelectorAll("[data-gallery-thumb]"));
    if (thumbs.length > 0) {
      thumbs.forEach((thumb) => {
        const src = thumb.getAttribute("data-src") || "";
        const alt = thumb.getAttribute("data-alt") || "";
        const caption = thumb.getAttribute("data-caption") || "";
        addItem(src, alt, caption);
      });
      return items;
    }

    // Single-photo (or non-gallery) slide: collect only this slide's lightbox triggers
    slideEl.querySelectorAll("[data-lightbox-src]").forEach((el) => {
      const src = el.getAttribute("data-lightbox-src") || "";
      const caption = el.getAttribute("data-lightbox-caption") || "";
      const imgEl = el.querySelector("img");
      addItem(src, imgEl ? imgEl.alt : caption, caption);
    });

    return items;
  }

  function showLightboxItem(index) {
    if (!activeLightboxItems.length || !lightboxImg) return;
    lightboxIndex = (index + activeLightboxItems.length) % activeLightboxItems.length;
    const item = activeLightboxItems[lightboxIndex];

    lightboxImg.src = item.src;
    lightboxImg.alt = item.alt || item.caption;
    if (lightboxCaption) {
      const prefix =
        activeLightboxItems.length > 1
          ? `${lightboxIndex + 1} / ${activeLightboxItems.length} · `
          : "";
      lightboxCaption.textContent = `${prefix}${item.caption}`;
    }
  }

  function openLightboxForTrigger(trigger) {
    if (!lightbox || !trigger) return;
    const slideEl = trigger.closest(".slide");
    const currentSrc = trigger.getAttribute("data-lightbox-src") || "";

    activeLightboxItems = collectSlidePhotos(slideEl);
    if (!activeLightboxItems.length && currentSrc) {
      const caption = trigger.getAttribute("data-lightbox-caption") || "";
      const imgEl = trigger.querySelector("img");
      activeLightboxItems = [{ src: currentSrc, alt: imgEl ? imgEl.alt : caption, caption }];
    }

    const isSingle = activeLightboxItems.length <= 1;
    lightbox.classList.toggle("is-single", isSingle);

    const foundIdx = activeLightboxItems.findIndex((item) => item.src === currentSrc);
    showLightboxItem(foundIdx >= 0 ? foundIdx : 0);

    isLightboxOpen = true;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    if (!lightbox || !isLightboxOpen) return;
    isLightboxOpen = false;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
  }

  document.querySelectorAll("[data-lightbox-src]").forEach((trigger) => {
    trigger.addEventListener("click", () => openLightboxForTrigger(trigger));
  });

  if (lightboxClose) {
    lightboxClose.addEventListener("click", closeLightbox);
  }
  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", () => {
      if (activeLightboxItems.length > 1) {
        showLightboxItem(lightboxIndex - 1);
      }
    });
  }
  if (lightboxNext) {
    lightboxNext.addEventListener("click", () => {
      if (activeLightboxItems.length > 1) {
        showLightboxItem(lightboxIndex + 1);
      }
    });
  }
  if (lightbox) {
    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });
  }

  // Keyboard navigation (handles modal, lightbox, and slide deck)
  const replayModal = document.getElementById("replay-modal");
  const replayTrigger = document.getElementById("replay-trigger");
  const replayConfirm = document.getElementById("replay-confirm");
  const replayCancel = document.getElementById("replay-cancel");

  function openReplayModal() {
    if (!replayModal) return;
    isReplayModalOpen = true;
    replayModal.classList.add("is-open");
    replayModal.setAttribute("aria-hidden", "false");
  }

  function closeReplayModal() {
    if (!replayModal || !isReplayModalOpen) return;
    isReplayModalOpen = false;
    replayModal.classList.remove("is-open");
    replayModal.setAttribute("aria-hidden", "true");
  }

  if (replayTrigger) {
    replayTrigger.addEventListener("click", openReplayModal);
  }
  if (replayCancel) {
    replayCancel.addEventListener("click", closeReplayModal);
  }
  if (replayConfirm) {
    replayConfirm.addEventListener("click", () => {
      closeReplayModal();
      goToSlide(0);
    });
  }
  if (replayModal) {
    replayModal.addEventListener("click", (event) => {
      if (event.target === replayModal) {
        closeReplayModal();
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (isReplayModalOpen) {
      if (event.key === "Escape") {
        closeReplayModal();
      }
      return;
    }

    if (isLightboxOpen) {
      if (event.key === "Escape") {
        closeLightbox();
      } else if (activeLightboxItems.length > 1 && event.key === "ArrowRight") {
        showLightboxItem(lightboxIndex + 1);
      } else if (activeLightboxItems.length > 1 && event.key === "ArrowLeft") {
        showLightboxItem(lightboxIndex - 1);
      }
      return;
    }

    if (event.key === "ArrowRight") {
      goToSlide(currentSlideIndex + 1);
    } else if (event.key === "ArrowLeft") {
      goToSlide(currentSlideIndex - 1);
    } else if (event.key === " " && !event.target.closest("button, a, input, textarea, select")) {
      event.preventDefault();
      isStoryPausedByUser = !isStoryPausedByUser;
      storyLastFrameAt = window.performance.now();
      updateStoryPlayUI();
    }
  });

  // Touch gesture tracking (prevents drags/scrolls from firing stray taps;
  // horizontal swipe browsing applies only inside the full-screen Lightbox)
  let touchStartX = 0;
  let touchStartY = 0;
  let lastTouchSwipeAt = 0;

  document.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true }
  );

  document.addEventListener(
    "touchend",
    (event) => {
      if (event.changedTouches.length !== 1) return;
      const dx = event.changedTouches[0].clientX - touchStartX;
      const dy = event.changedTouches[0].clientY - touchStartY;

      if (Math.abs(dx) > 16 || Math.abs(dy) > 16) {
        lastTouchSwipeAt = Date.now();
      }

      if (
        isLightboxOpen &&
        activeLightboxItems.length > 1 &&
        Math.abs(dx) > 54 &&
        Math.abs(dx) > Math.abs(dy) * 1.4
      ) {
        if (dx < 0) {
          showLightboxItem(lightboxIndex + 1);
        } else {
          showLightboxItem(lightboxIndex - 1);
        }
      }
    },
    { passive: true }
  );

  // Spotify Wrapped / Stories-style hold-to-pause & left/right screen tap navigation
  const storyDeck = document.getElementById("story-deck");
  if (storyDeck) {
    const interactiveSelector =
      "button, a, [role='button'], [role='tab'], .gallery-strip, .story-chrome, .confirm-modal, .lightbox, input, textarea, select";

    storyDeck.addEventListener("pointerdown", (event) => {
      if (isLightboxOpen || isReplayModalOpen) return;
      if (event.target.closest(interactiveSelector)) return;
      isStoryHeld = true;
      holdStartAt = Date.now();
      holdWasLongPress = false;
    });

    function releaseStoryHold() {
      if (!isStoryHeld) return;
      if (Date.now() - holdStartAt > 260) {
        holdWasLongPress = true;
      }
      isStoryHeld = false;
      storyLastFrameAt = window.performance.now();
    }

    window.addEventListener("pointerup", releaseStoryHold);
    window.addEventListener("pointercancel", releaseStoryHold);

    storyDeck.addEventListener("click", (event) => {
      if (isLightboxOpen || isReplayModalOpen) return;
      if (Date.now() - lastTouchSwipeAt < 350) return;
      if (holdWasLongPress) {
        holdWasLongPress = false;
        return;
      }

      // Ignore clicks on interactive controls, photos, links, or text selections
      if (event.target.closest(interactiveSelector)) {
        return;
      }

      const selection = window.getSelection ? window.getSelection().toString().trim() : "";
      if (selection.length > 0) return;

      const isRightSide = event.clientX >= window.innerWidth / 2;
      if (isRightSide) {
        // Start ambient soundtrack gently if advancing from the opening cover
        if (currentSlideIndex === 0 && !soundtrack.isPlaying && !userExplicitlyMuted) {
          soundtrack.start();
        }
        goToSlide(currentSlideIndex + 1);
      } else {
        goToSlide(currentSlideIndex - 1);
      }
    });
  }

  /* ========================================================================
     3. Golden Dust Motes / Sanctuary Light Particles Canvas
     ======================================================================== */
  const canvas = document.getElementById("light-particles");

  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];
    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;

    function createParticle(randomY) {
      const wrappedPalette = [
        "30, 215, 96",   // Spotify mint green
        "0, 229, 255",   // electric cyan
        "255, 62, 157",  // vivid magenta
        "155, 102, 255", // luminous violet
        "255, 255, 255", // crisp starlight white
      ];
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 10 + Math.random() * 60,
        radius: 0.7 + Math.random() * 2.1,
        vy: -(0.12 + Math.random() * 0.28),
        vx: (Math.random() - 0.5) * 0.16,
        alphaBase: 0.16 + Math.random() * 0.44,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.008 + Math.random() * 0.015,
        depth: 0.4 + Math.random() * 1.1,
        rgb: wrappedPalette[Math.floor(Math.random() * wrappedPalette.length)],
      };
    }

    function resizeCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.min(58, Math.max(24, Math.floor((width * height) / 24000)));
      particles = Array.from({ length: targetCount }, () => createParticle(true));
    }

    function renderFrame() {
      ctx.clearRect(0, 0, width, height);

      // Gentle pointer parallax easing
      smoothX += (pointerX - smoothX) * 0.04;
      smoothY += (pointerY - smoothY) * 0.04;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];

        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          p.phase += p.twinkleSpeed;

          if (p.y < -20) {
            particles[i] = createParticle(false);
            continue;
          }
          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
        }

        const twinkle = 0.6 + 0.4 * Math.sin(p.phase);
        const alpha = p.alphaBase * twinkle;
        const drawX = p.x + smoothX * p.depth * 14;
        const drawY = p.y + smoothY * p.depth * 14;

        // Soft luminous glow
        const glowRadius = p.radius * 4.5;
        const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, glowRadius);
        grad.addColorStop(0, `rgba(${p.rgb}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${p.rgb}, ${(alpha * 0.28).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${p.rgb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(drawX, drawY, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        window.requestAnimationFrame(renderFrame);
      }
    }

    window.addEventListener("resize", resizeCanvas, { passive: true });
    window.addEventListener(
      "pointermove",
      (event) => {
        pointerX = (event.clientX / Math.max(width, 1) - 0.5) * 2;
        pointerY = (event.clientY / Math.max(height, 1) - 0.5) * 2;
      },
      { passive: true }
    );

    resizeCanvas();
    renderFrame();
  }
})();
