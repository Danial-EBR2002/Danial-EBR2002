import { WORLD, findNearbyInteractable, createPlayerState, stationAt, stepPlayer } from "./world.js";
import { renderWorld } from "./renderer.js";
import { createInputController } from "./input.js";
import { createPortfolioUI } from "./ui.js";

const canvas = document.getElementById("game-canvas");
const context = canvas?.getContext("2d", { alpha: false });
const ui = createPortfolioUI();

if (!canvas || !context) {
  ui.announce("The pixel map is unavailable in this browser. Use Quick Navigation or the complete profile below.");
} else {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let player = createPlayerState();
  let nearby = null;
  let previousTime = 0;
  let frameId = 0;
  const input = createInputController(canvas, () => ui.openNearby());

  function animate(now) {
    const elapsed = previousTime === 0 ? 0 : Math.min(now - previousTime, 50);
    previousTime = now;
    if (ui.getMode() === "explore" && !document.querySelector("dialog[open]")) {
      player = stepPlayer(player, input.getDirection(), elapsed);
      nearby = findNearbyInteractable(player);
      ui.setNearby(nearby);
      renderWorld(context, player, nearby, now, reducedMotion.matches, ui.getVisited());
    }
    frameId = window.requestAnimationFrame(animate);
  }

  // Mouse and touch users can click an object directly; it opens when the
  // character is next to it, otherwise the status line says to walk closer.
  function worldPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (WORLD.width / bounds.width),
      y: (event.clientY - bounds.top) * (WORLD.height / bounds.height),
    };
  }
  function onCanvasClick(event) {
    const point = worldPoint(event);
    const station = stationAt(point.x, point.y);
    if (!station) return;
    if (nearby?.id === station.id) ui.openNearby();
    else ui.announce(`Walk up to the ${station.label} to use it.`);
  }
  function onCanvasMove(event) {
    const point = worldPoint(event);
    canvas.style.cursor = stationAt(point.x, point.y) ? "pointer" : "";
  }
  canvas.addEventListener("click", onCanvasClick);
  canvas.addEventListener("pointermove", onCanvasMove);

  frameId = window.requestAnimationFrame(animate);
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    window.cancelAnimationFrame(frameId);
    canvas.removeEventListener("click", onCanvasClick);
    canvas.removeEventListener("pointermove", onCanvasMove);
    input.dispose();
  });
}
