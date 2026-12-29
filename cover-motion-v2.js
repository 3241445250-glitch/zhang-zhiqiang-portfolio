(() => {
  const hero = document.querySelector(".hero");
  if (!hero || hero.dataset.ready) return;
  hero.dataset.ready = "true";
  const takes = Array.from(hero.querySelectorAll(".take"));
  const controls = hero.querySelector(".cover-controls");
  const counter = controls.querySelector(".film-counter");
  const toggle = controls.querySelector(".motion-toggle");
  const status = controls.querySelector("[role=status]");
  const viewer = document.querySelector("#video-lightbox");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let inView = true;
  let stopped = false;
  let current = 0;
  let requestId = 0;

  function setMotionIcon(on) {
    toggle.setAttribute("aria-label", on ? "暂停影像" : "播放影像");
    toggle.classList.toggle("stopped", !on);
  }

  function syncMotion(userGesture = false) {
    const id = ++requestId;
    const active = takes[current];
    const moving = active instanceof HTMLVideoElement;
    toggle.hidden = !moving;
    if (!moving) return;
    if (stopped || document.hidden || (userGesture !== true && !inView) || viewer?.open) {
      active.autoplay = false;
      active.pause();
      setMotionIcon(false);
      return;
    }
    active.defaultMuted = true;
    active.muted = true;
    active.loop = true;
    active.playsInline = true;
    active.autoplay = true;
    function play(retry) {
      if (id !== requestId) return;
      active.play().then(() => {
        if (id === requestId) setMotionIcon(!active.paused);
      }).catch(() => {
        if (id !== requestId) return;
        // A newly revealed video may need one paint before inline playback.
        if (retry) requestAnimationFrame(() => play(false));
        else setMotionIcon(false);
      });
    }
    play(true);
  }

  function step(by) {
    const outgoing = takes[current];
    if (outgoing instanceof HTMLVideoElement) {
      outgoing.autoplay = false;
      outgoing.pause();
    }
    outgoing.classList.remove("active");
    current = (current + by + takes.length) % takes.length;
    // A deliberate selection starts the newly selected clip, even after a pause.
    stopped = false;
    takes[current].classList.add("active");
    counter.firstElementChild.textContent = String(current + 1).padStart(2, "0");
    counter.style.setProperty("--progress", (current + 1) / takes.length);
    status.textContent = "个人影像，第 " + (current + 1) + " 幅，共 " + takes.length + " 幅";
    syncMotion(true);
  }

  counter.style.setProperty("--progress", 1 / takes.length);
  controls.hidden = false;
  const clips = takes.filter(take => take instanceof HTMLVideoElement);
  clips.forEach(clip => {
    clip.addEventListener("playing", () => {
      if (clip === takes[current] && clip.autoplay) setMotionIcon(true);
      else clip.pause();
    });
  });
  // Warm the short silent clips after the initial portrait loads.
  function preloadClips() {
    if (document.hidden || !inView || navigator.connection?.saveData) return;
    clips.forEach(clip => { clip.preload = "auto"; });
  }
  if (document.readyState === "complete") preloadClips();
  else window.addEventListener("load", preloadClips, { once: true });
  controls.querySelectorAll("[data-step]").forEach(button => {
    button.addEventListener("click", () => step(Number(button.dataset.step)));
  });
  toggle.addEventListener("click", () => {
    stopped = !takes[current].paused;
    syncMotion(true);
  });
  hero.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  });
  let touch;
  hero.addEventListener("touchstart", event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  hero.addEventListener("touchend", event => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    const dy = event.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 2)) step(dx > 0 ? -1 : 1);
    touch = null;
  }, { passive: true });
  viewer?.addEventListener("close", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
  reduced.addEventListener?.("change", () => {
    if (reduced.matches) {
      stopped = true;
      syncMotion();
    }
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncMotion();
    }).observe(hero);
  }
})();
