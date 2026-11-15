export const PROJECT_FILTERS = Object.freeze(["all", "systems", "research", "experiments"]);

export function filterProjectCards(cards, requestedFilter = "all") {
  const filter = PROJECT_FILTERS.includes(requestedFilter) ? requestedFilter : "all";
  let visible = 0;
  for (const card of cards) {
    card.hidden = filter !== "all" && card.dataset.category !== filter;
    if (!card.hidden) visible += 1;
  }
  return { filter, visible };
}

export function initPortfolio(root = document) {
  const cards = [...root.querySelectorAll("[data-project-card]")];
  const buttons = [...root.querySelectorAll("[data-project-filter]")];
  const grid = root.getElementById("project-grid");
  const result = root.getElementById("project-result");
  const filters = root.getElementById("project-filters");
  const menu = root.getElementById("mobile-menu");

  function selectFilter(requestedFilter) {
    const { filter, visible } = filterProjectCards(cards, requestedFilter);
    if (grid) grid.dataset.filter = filter;
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.projectFilter === filter));
    }
    if (result) result.textContent = `${visible} ${visible === 1 ? "project" : "projects"} / ${filter === "all" ? "all work" : filter}`;
  }

  for (const button of buttons) {
    button.addEventListener("click", () => selectFilter(button.dataset.projectFilter));
  }
  if (filters && cards.length) filters.hidden = false;
  selectFilter("all");

  // Native details keeps the mobile menu usable even without JavaScript.
  for (const link of menu?.querySelectorAll("a") ?? []) {
    link.addEventListener("click", () => { menu.open = false; });
  }
  menu?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.querySelector("summary")?.focus();
  });

  const links = [...root.querySelectorAll("[data-section-link]")];
  if (typeof IntersectionObserver !== "undefined") {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (!visible.length) return;
      const id = visible[0].target.id;
      for (const link of links) {
        if (link.getAttribute("href") === `#${id}`) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }, { rootMargin: "-10% 0px -65% 0px" });
    for (const section of root.querySelectorAll("[data-observed-section]")) observer.observe(section);
    globalThis.addEventListener("pagehide", (event) => { if (!event.persisted) observer.disconnect(); }, { once: true });
  }
  return { selectFilter };
}

if (typeof document !== "undefined") initPortfolio();
