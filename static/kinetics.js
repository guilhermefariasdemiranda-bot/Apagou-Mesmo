(() => {
  const art = document.querySelector(".signal-art");
  if (!art) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  let visible = true, nextFrame = 0;
  function reset() {
    cancelAnimationFrame(nextFrame);
    nextFrame = 0;
    art.style.setProperty("--rx", "0deg");
    art.style.setProperty("--ry", "0deg");
  }
  function update() {
    const running = !reduced.matches && visible && !document.hidden;
    art.dataset.playing = String(running);
    if (!running) reset();
  }
  art.addEventListener("pointermove", event => {
    if (!fine.matches || art.dataset.playing !== "true" || nextFrame) return;
    nextFrame = requestAnimationFrame(() => {
      nextFrame = 0;
      const box = art.getBoundingClientRect();
      art.style.setProperty("--rx", ((.5 - (event.clientY-box.top)/box.height)*11)+"deg");
      art.style.setProperty("--ry", (((event.clientX-box.left)/box.width-.5)*16)+"deg");
    });
  });
  art.addEventListener("pointerleave", reset);
  reduced.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);
  new IntersectionObserver(entries => {visible = entries[0].isIntersecting; update();}).observe(art);
  update();
})();