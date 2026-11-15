import { GITHUB_PROFILE, PANELS, PROJECTS } from "./portfolio-data.js";
import { PANEL_IDS, createPlayerState } from "./world.js";
import { getDanialTopics, getDanialGreeting, getDanialActivityLabel, translateDialogue } from "./conversations.js";
import { drawPlayerSprite } from "./sprite.js";

function makeElement(tag, className, textContent) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (textContent !== undefined) element.textContent = textContent;
  return element;
}

function renderProjectCards(container) {
  if (!container) return;
  const fragment = document.createDocumentFragment();
  for (const project of PROJECTS) {
    const card = makeElement("article", "project-card");
    if (project.focus) card.dataset.focus = project.focus;
    const title = makeElement("h3", "", project.title);
    const description = makeElement("p", "", project.description);
    const tags = makeElement("div", "project-tags");
    tags.setAttribute("aria-label", "Technologies and topics");
    for (const technology of project.technologies) {
      tags.append(makeElement("span", "project-tag", technology));
    }
    card.append(title, description, tags);
    if (project.url) {
      const link = makeElement("a", "project-link", `Open ${project.repository} repository ↗`);
      link.href = project.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.append(link);
    } else if (project.note) {
      card.append(makeElement("p", "project-note", project.note));
    }
    fragment.append(card);
  }
  container.replaceChildren(fragment);
}

function copyBody(source, destination) {
  const original = source.querySelector(".archive-panel__body");
  if (!original) return;
  const body = original.cloneNode(true);
  body.removeAttribute("id");
  for (const element of body.querySelectorAll("[id]")) element.removeAttribute("id");
  for (const link of body.querySelectorAll("a[href^='https://']")) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  destination.replaceChildren(body);
}

export function createPortfolioUI(onModeChange = () => {}, onWorldInteract = () => false) {
  const dialog = document.getElementById("info-dialog");
  const title = document.getElementById("dialog-title");
  const kicker = document.getElementById("dialog-kicker");
  const content = document.getElementById("dialog-content");
  const explore = document.getElementById("explore-mode");
  const quick = document.getElementById("quick-mode");
  const status = document.getElementById("game-status");
  const prompt = document.getElementById("interaction-prompt");
  const readerStatus = document.getElementById("screen-reader-status");
  const canvas = document.getElementById("game-canvas");
  const startScreen = document.getElementById("start-screen");
  const locationLabel = document.getElementById("game-location");
  const questMessage = document.getElementById("quest-message");
  const isGame = Boolean(startScreen);
  let started = !isGame;
  let paused = isGame;
  let lastLocation = "";
  let lastTrigger = null;
  let activeMode = "explore";
  let nearbyStation = null;
  let conversationLocale = "fa"; // Persian-first; the choice lasts for this page visit.
  const visited = new Set();
  const progressCount = document.getElementById("file-progress-count");
  const progressBar = document.getElementById("file-progress-bar");
  const progressTrack = document.getElementById("file-progress-track");

  renderProjectCards(document.getElementById("project-grid"));

  function setStatus(message) {
    if (status && status.textContent !== message) status.textContent = message;
    if (readerStatus && readerStatus.textContent !== message) readerStatus.textContent = message;
  }

  function setMode(mode) {
    activeMode = mode === "quick" ? "quick" : "explore";
    const quickActive = activeMode === "quick";
    if (explore) explore.hidden = quickActive && !isGame;
    if (quick) quick.hidden = !quickActive;
    if (isGame && startScreen) startScreen.hidden = quickActive || !paused;
    document.body.dataset.navigationMode = activeMode;
    for (const button of document.querySelectorAll("[data-mode]")) {
      const selected = button.dataset.mode === activeMode;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    if (quickActive) {
      setStatus("The journal is open. Choose a file, or return to the district.");
    } else {
      setStatus("Walk with WASD or arrow keys. Press E near an object, or open the journal.");
    }
    onModeChange(activeMode);
  }

  function enterWorld() {
    started = true;
    paused = false;
    if (startScreen) startScreen.hidden = true;
    setMode("explore");
    canvas?.scrollIntoView({ block: "center", behavior: "auto" });
    canvas?.focus({ preventScroll: true });
  }

  function pauseWorld() {
    if (!isGame || dialog?.open) return;
    paused = true;
    setMode("explore");
    const startTitle = document.getElementById("start-title");
    const startCopy = document.getElementById("start-copy");
    const startAction = document.getElementById("start-action");
    if (started) {
      if (startTitle) startTitle.textContent = "Session on standby.";
      if (startCopy) startCopy.textContent = "Your discoveries and your place in the district are right where you left them. Reconnect when you’re ready.";
      if (startAction) startAction.textContent = "Resume exploring";
    }
    startScreen?.querySelector("[data-enter-world]")?.focus({ preventScroll: true });
    setStatus("Session paused. Resume exploring whenever you’re ready.");
  }

  function closeJournal() {
    setMode("explore");
    if (started && !paused) canvas?.focus({ preventScroll: true });
    else startScreen?.querySelector("[data-enter-world]")?.focus({ preventScroll: true });
  }

  function setLocation(room) {
    const label = room?.title ?? "District hallway";
    if (label === lastLocation) return;
    lastLocation = label;
    if (locationLabel) locationLabel.textContent = label;
    if (started && !paused) setStatus(`${label}. Look around for a highlighted object.`);
  }

  function markVisited(id) {
    if (!PANEL_IDS.includes(id) || visited.has(id)) return;
    visited.add(id);
    const total = PANEL_IDS.length;
    for (const trigger of document.querySelectorAll(`[data-open-panel="${id}"]`)) {
      trigger.closest("li")?.classList.add("is-visited");
      if (trigger.classList.contains("quick-tile")) trigger.classList.add("is-visited");
    }
    if (progressCount) progressCount.textContent = `${visited.size} / ${total}`;
    if (progressBar) progressBar.style.width = `${Math.round((visited.size / total) * 100)}%`;
    progressTrack?.setAttribute("aria-valuenow", String(visited.size));
    if (questMessage) questMessage.textContent = visited.size === total
      ? "All six discovered. Thanks for stopping by!"
      : `${total - visited.size} ${total - visited.size === 1 ? "file" : "files"} left to discover.`;
    if (visited.size === total) {
      setStatus("All six portfolio files opened. Thanks for exploring the whole office!");
    }
  }

  // Highlights and scrolls to one topic inside an opened file, e.g. the SDN
  // board opens Research Lab at the SDN entry instead of at the top.
  function focusTopic(topic) {
    if (!topic || !content) return;
    const target = [...content.querySelectorAll("[data-focus]")].find((element) => element.dataset.focus === topic);
    if (!target) return;
    target.classList.add("is-focused");
    target.scrollIntoView({ block: "start", behavior: "auto" });
  }

  function resetDialoguePresentation() {
    dialog?.setAttribute("lang", "en");
    dialog?.setAttribute("dir", "ltr");
    status?.setAttribute("lang", "en");
    status?.setAttribute("dir", "ltr");
    readerStatus?.setAttribute("lang", "en");
    const system = document.querySelector("[data-dialog-system-label]");
    const close = document.querySelector("[data-dialog-close-label]");
    if (system) system.textContent = "TERMINAL SESSION";
    if (close) close.textContent = "CLOSE";
    document.querySelector("[data-close-dialog]")?.setAttribute("aria-label", "Close panel");
  }

  function openPanel(id, trigger = document.activeElement, topic = "") {
    const panel = PANELS[id];
    const source = panel && document.getElementById(panel.sectionId);
    if (!panel || !source || !dialog || !title || !content) {
      setStatus("That portfolio file is not available. Use the complete profile below.");
      return false;
    }
    lastTrigger = trigger instanceof HTMLElement ? trigger : null;
    dialog.classList.remove("is-conversation");
    document.body.classList.remove("has-conversation");
    resetDialoguePresentation();
    title.textContent = panel.title;
    if (kicker) kicker.textContent = `CSIO TERMINAL / ${panel.file}`;
    copyBody(source, content);
    document.body.classList.add("has-open-file");
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    dialog.scrollTop = 0;
    focusTopic(topic);
    markVisited(id);
    return true;
  }

  function openConversation(danial, trigger = canvas) {
    if (!dialog || !title || !content || danial?.id !== "danial") return false;
    lastTrigger = trigger instanceof HTMLElement ? trigger : canvas;
    let selectedTopicId = null;

    function renderConversation() {
      const locale = conversationLocale;
      const t = (source) => translateDialogue(locale, source);
      const topics = getDanialTopics(locale);
      const numbers = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US");
      dialog.setAttribute("lang", locale);
      dialog.setAttribute("dir", locale === "fa" ? "rtl" : "ltr");
      status?.setAttribute("lang", locale);
      status?.setAttribute("dir", locale === "fa" ? "rtl" : "ltr");
      readerStatus?.setAttribute("lang", locale);
      title.textContent = t("Talk to Danial");
      if (kicker) kicker.textContent = t("IN-WORLD CONVERSATION / AUTHORED PORTFOLIO DIALOGUE");
      const system = document.querySelector("[data-dialog-system-label]");
      const close = document.querySelector("[data-dialog-close-label]");
      if (system) system.textContent = t("TERMINAL SESSION");
      if (close) close.textContent = t("CLOSE");
      document.querySelector("[data-close-dialog]")?.setAttribute("aria-label", t("Close conversation"));

      const conversation = makeElement("section", "conversation");
      const transmission = makeElement("div", "conversation-transmission");
      const speaker = makeElement("header", "conversation-speaker");
      const portrait = makeElement("canvas", "conversation-portrait");
      portrait.width = 24;
      portrait.height = 36;
      portrait.setAttribute("aria-hidden", "true");
      const portraitContext = portrait.getContext?.("2d");
      if (portraitContext) drawPlayerSprite(portraitContext, createPlayerState(7, 9), 0, true);
      const identity = makeElement("div", "conversation-identity");
      identity.append(makeElement("span", "conversation-channel", t("IN PERSON / LOCAL SESSION")),
        makeElement("h3", "conversation-name", t("Danial Ebrazeh")),
        makeElement("span", "conversation-activity", getDanialActivityLabel(danial, locale)));
      speaker.append(portrait, identity);
      const playerLine = makeElement("p", "conversation-player-line");
      playerLine.hidden = true;
      const reply = makeElement("p", "conversation-reply", getDanialGreeting(danial, locale));
      reply.setAttribute("role", "status");
      reply.setAttribute("aria-live", "polite");
      reply.setAttribute("tabindex", "0");
      transmission.append(speaker, playerLine, reply,
        makeElement("p", "conversation-note", t("Scripted portfolio dialogue. No message is sent.")));

      const responses = makeElement("div", "conversation-responses");
      const languages = makeElement("div", "conversation-languages");
      languages.setAttribute("role", "group");
      languages.setAttribute("aria-label", t("Conversation language"));
      for (const [code, label] of [["fa", "فارسی"], ["en", "English"]]) {
        const button = makeElement("button", "conversation-language", label);
        button.type = "button";
        button.dataset.dialogueLanguage = code;
        button.setAttribute("lang", code);
        button.setAttribute("dir", code === "fa" ? "rtl" : "ltr");
        button.setAttribute("aria-pressed", String(locale === code));
        button.addEventListener("click", () => {
          conversationLocale = code;
          renderConversation();
          content.querySelector(`[data-dialogue-language="${code}"]`)?.focus({ preventScroll: true });
        });
        languages.append(button);
      }
      responses.append(languages, makeElement("p", "conversation-response-label", t("CHOOSE YOUR RESPONSE")));
      const choices = makeElement("div", "conversation-choices");
      choices.setAttribute("role", "group");
      choices.setAttribute("aria-label", t("Ask Danial about himself"));
      const fileButton = makeElement("button", "pixel-button conversation-file");
      fileButton.type = "button";
      fileButton.hidden = true;
      fileButton.setAttribute("aria-keyshortcuts", "F");
      let selectedTopic = null;

      function selectTopic(topic, button, focus = true) {
        selectedTopic = topic;
        selectedTopicId = topic.id;
        playerLine.textContent = `${t("YOU")} // ${topic.question}`;
        playerLine.hidden = false;
        reply.textContent = topic.answer;
        reply.scrollTop = 0;
        for (const choice of choices.querySelectorAll("button")) choice.setAttribute("aria-pressed", String(choice === button));
        fileButton.hidden = !topic.panel;
        fileButton.replaceChildren();
        if (topic.panel) fileButton.append(makeElement("span", "", topic.linkLabel), makeElement("kbd", "", "F"));
        if (focus) button.focus({ preventScroll: true });
      }

      for (const [index, topic] of topics.entries()) {
        const button = makeElement("button", "conversation-choice");
        button.type = "button";
        button.dataset.topic = topic.id;
        button.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-keyshortcuts", String(index + 1));
        const copy = makeElement("span", "conversation-choice-copy");
        copy.append(makeElement("small", "conversation-topic", topic.tag), makeElement("span", "", topic.question));
        const arrow = makeElement("span", "conversation-choice-arrow", locale === "fa" ? "‹" : "›");
        arrow.setAttribute("aria-hidden", "true");
        const number = makeElement("kbd", "conversation-number", numbers.format(index + 1));
        number.setAttribute("dir", "ltr");
        button.append(number, copy, arrow);
        button.addEventListener("click", () => selectTopic(topic, button));
        choices.append(button);
      }
      fileButton.addEventListener("click", () => {
        if (selectedTopic?.panel) openPanel(selectedTopic.panel, canvas, selectedTopic.focus);
      });
      const goodbye = makeElement("button", "conversation-goodbye");
      goodbye.type = "button";
      goodbye.append(makeElement("kbd", "", "Esc"), makeElement("span", "", t("Leave conversation")));
      goodbye.addEventListener("click", () => dialog.close());
      responses.append(choices, fileButton, goodbye,
        makeElement("p", "conversation-controls", t("1–5 CHOOSE · ↑↓ SELECT · ENTER REPLY")));
      conversation.append(transmission, responses);
      content.replaceChildren(conversation);
      const selected = topics.find((topic) => topic.id === selectedTopicId);
      if (selected) selectTopic(selected, choices.querySelector(`[data-topic="${selected.id}"]`), false);
      setStatus(t("Talking to Danial. Choose a topic, or close the conversation to keep exploring."));
    }

    renderConversation();
    dialog.classList.add("is-conversation");
    document.body.classList.add("has-open-file");
    document.body.classList.add("has-conversation");
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else dialog.setAttribute("open", "");
    dialog.scrollTop = 0;
    content.querySelector(".conversation-choice")?.focus({ preventScroll: true });
    return true; // Personal conversation alone never discovers a portfolio file.
  }

  const clockFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
  const localZone = clockFormat.resolvedOptions().timeZone;
  function setDanial(danial, date) {
    const presence = document.getElementById("danial-presence");
    const clock = document.getElementById("world-clock");
    const activity = danial.arrived ? danial.activity.label : `Heading to ${danial.activity.label.toLowerCase()}`;
    const label = `Danial · ${activity}`;
    if (presence && presence.textContent !== label) presence.textContent = label;
    const time = `LOCAL ${clockFormat.format(date)}`;
    if (clock && clock.textContent !== time) {
      clock.textContent = time;
      clock.setAttribute("datetime", date.toISOString());
      clock.setAttribute("title", `Your browser clock (${localZone}). CSIO shift: 08:00–15:00 daily.`);
    }
  }

  function openNearby() {
    if (!nearbyStation) {
      setStatus("Nothing to use here. Walk up to a highlighted object or use Quick Navigation.");
      return false;
    }
    if (nearbyStation.kind === "seat" || nearbyStation.kind === "npc") return onWorldInteract(nearbyStation);
    return openPanel(nearbyStation.panel, document.activeElement, nearbyStation.focus);
  }

  function setNearby(station) {
    if ((station?.id ?? null) === (nearbyStation?.id ?? null) && station?.actionLabel === nearbyStation?.actionLabel) return;
    nearbyStation = station ?? null;
    if (!prompt) return;
    if (station) {
      prompt.textContent = `E / ENTER  ·  ${station.actionLabel ?? station.label}`;
      prompt.hidden = false;
      setStatus(station.kind === "seat"
        ? `${station.actionLabel}. Press E or Enter, or tap Interact. Sitting does not change file progress.`
        : station.kind === "npc" ? "Danial is nearby. Press E or Enter, or tap Interact, to talk."
          : `${station.label}: press E or Enter, or tap Interact, to open it.`);
    } else {
      prompt.hidden = true;
      if (activeMode === "explore" && !dialog?.open) {
        setStatus("Walk with WASD or arrow keys. Press E near an object, or open the journal.");
      }
    }
  }

  for (const button of document.querySelectorAll("[data-mode]")) {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  }
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const enterTrigger = event.target.closest("[data-enter-world]");
    if (enterTrigger) {
      event.preventDefault();
      enterWorld();
      return;
    }
    if (event.target.closest("[data-pause-world]")) {
      pauseWorld();
      return;
    }
    if (event.target.closest("[data-close-journal]")) {
      closeJournal();
      return;
    }
    const closeButton = event.target.closest("[data-close-dialog]");
    if (closeButton && dialog?.open) {
      dialog.close();
      return;
    }
    const trigger = event.target.closest("[data-open-panel]");
    if (trigger && openPanel(trigger.dataset.openPanel, trigger, trigger.dataset.focus)) {
      event.preventDefault();
    }
  });
  if (isGame) document.addEventListener("keydown", (event) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (dialog?.open) {
      if (!dialog.classList.contains("is-conversation")) return;
      const choices = [...content.querySelectorAll(".conversation-choice")];
      const key = event.key.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
        .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
      const readingReply = event.target instanceof Element && event.target.closest(".conversation-reply");
      if (/^[1-9]$/.test(key)) {
        const choice = choices[Number(key) - 1];
        if (choice) { event.preventDefault(); choice.click(); }
      } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && choices.length && !readingReply) {
        event.preventDefault();
        const current = choices.indexOf(document.activeElement);
        const forward = event.key === "ArrowDown";
        const index = current < 0 ? (forward ? 0 : choices.length - 1)
          : (current + (forward ? 1 : -1) + choices.length) % choices.length;
        choices[index].focus();
      } else if (event.key.toLowerCase() === "f" || event.code === "KeyF") {
        const file = content.querySelector(".conversation-file");
        if (file && !file.hidden) { event.preventDefault(); file.click(); }
      }
      return; // Enter and Escape retain their native button/dialog behavior.
    }
    if (event.key.toLowerCase() === "j") {
      event.preventDefault();
      if (activeMode === "quick") closeJournal();
      else {
        setMode("quick");
        quick?.querySelector("[data-close-journal]")?.focus({ preventScroll: true });
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (activeMode === "quick") closeJournal();
      else if (paused && started) enterWorld();
      else pauseWorld();
    }
  });
  dialog?.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog?.addEventListener("close", () => {
    document.body.classList.remove("has-open-file");
    document.body.classList.remove("has-conversation");
    dialog.classList.remove("is-conversation");
    resetDialoguePresentation();
    setStatus(activeMode === "quick" ? "The journal is open. Choose a real portfolio file below."
      : paused ? "Session paused. Resume exploring or open the journal."
        : "Walk with WASD or arrow keys. Approach a terminal and press E.");
    content?.replaceChildren();
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
  });

  // Profile link is kept as a page anchor too, so it remains useful when JS is off.
  const profileLinks = document.querySelectorAll("[data-profile-url]");
  for (const link of profileLinks) link.href = GITHUB_PROFILE;

  if (isGame) startScreen.querySelector("[data-enter-world]")?.focus({ preventScroll: true });

  return {
    enterWorld,
    pauseWorld,
    closeJournal,
    setLocation,
    isPlaying: () => started && !paused && activeMode === "explore" && !dialog?.open,
    getState: () => ({ started, paused, mode: activeMode }),
    openNearby,
    openPanel,
    openConversation,
    setDanial,
    setMode,
    setNearby,
    getMode: () => activeMode,
    getVisited: () => visited,
    announce: setStatus,
  };
}
