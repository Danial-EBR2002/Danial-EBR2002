# DANIAL.EXE — Danial’s Neon District

A game-first, static cyberpunk pixel-art portfolio. Explore a seven-room neon district, access portfolio terminals, or open any file directly from the district journal. Built with native HTML, CSS, canvas and JavaScript; no runtime dependencies, external fonts, APIs, package installation, or build step are required.

The playable experience uses dark alloy floors and steel walls, cyan/magenta light rails, geometric circuit panels, rainy night-skyline windows, glowing terminals and matching dark HUD, journal and file dialogs. Neon particles, rain and rail activity share the reduced-motion-aware ambient clock. The separate readable editorial portfolio retains its original presentation.

## Entrances

- `index.html` (the homepage): the cyberpunk pixel-art district. Uses `office.css`, `src/office.js`, the shared world/renderer/avatar/input modules, and `src/ui.js`.
- `portfolio.html`: the preserved readable editorial portfolio. Uses its existing `styles.css` and `src/main.js`, including project filters, native details and mobile navigation.
- `office.html`: a backwards-compatible entrance that redirects to the game homepage, preserving query parameters and hash destinations when JavaScript is enabled. Its native fallback links also reach both experiences.
- `README.md`: the separate GitHub profile surface, not the portfolio homepage.

## Playing

Enter the district to start. You control a separate helmeted visitor; Danial is an independent character. Move with WASD or arrow keys while the canvas is focused. Walk up to a highlighted object and press E or Enter (or tap Interact) to open its portfolio file. Click nearby objects to interact directly. Phones and touch devices get a directional pad and interaction button, plus a player-follow camera rather than a miniature whole map.

Walk up to a chair, armchair, stool, floor cushion or sofa and press E/Enter (or tap Interact) to sit. A short ease-in animation lowers the avatar onto the seat with bent knees and resting hands. Interact again to stand and return to the exact safe spot where you approached. Movement is locked during seating; pause and journal menus preserve the pose. Reduced motion skips the transition and freezes the seated foot swing. Seats do not count as portfolio discoveries.

Danial’s daily routine follows the visitor’s browser-local clock (shown in the HUD): **00:00–02:00** is gaming time in his bedroom, **02:00–07:00** is sleep, and **08:00–15:00** is his CSIO shift (starts inclusive, ends exclusive). At 07:00–08:00 and 15:00–24:00 he chooses an ordinary room/activity in five-minute slots, avoids immediately repeating the same activity, and walks through real collision-safe paths instead of teleporting when his schedule changes. Gaming and sleep never enter the random activity pool. The bedroom contains a gaming setup and a bed; neither adds a portfolio discovery. While asleep, Danial rests under the covers and interaction reports “Sleeping until 07:00” without waking him. At 07:00 he gets up and resumes his routine. These are in-game activities, not live availability claims. Pausing or opening a menu/conversation freezes his movement; the clock remains real, and the routine catches up on resume.

Walk near Danial and press E/Enter, click him, or tap Interact to talk. The game-style dialogue offers owner-authored personal topics: introduction, personality, off-work interests, CSIO work and future ambitions. It is not an AI chat or a message sent to Danial. Talking does not discover files. Choosing a file link from a topic opens the existing real portfolio file and updates progress normally. Personality and interests have no unrelated file link.

Conversations start in Persian with proper RTL layout. The فارسی / English controls switch only the dialogue, preserve the selected topic and remember the language for the current page visit. The game shell and readable portfolio remain English. Number keys 1–5 (including Persian/Arabic digits), arrow navigation, native Enter/Escape and the F file shortcut work alongside pointer/touch controls. Personal dialogue text and translations live in `src/conversations.js`; the voice is friendly, confident and thoughtful, with gentle sarcasm rather than forced jokes. The CEO role is explicitly a future ambition, not a current title.

All seven doors slide open as a character approaches. Closed/opening doors gate entry; keep walking toward one to enter after it opens. Occupants keep it open, and it closes after they leave. Both Danial and the visitor use these doors. Reduced motion snaps door transitions without disabling movement.

J opens/closes the journal. Escape closes an open portfolio dialog, returns from the journal, or pauses/resumes the game. The pause menu preserves the player’s position and discoveries. Progress counts six unique files, not repeated stations: the NLP and SDN stations share the research file, and the VM Center console shares the projects file. The identity file is available separately and does not increase that count. Progress lasts for the current page visit; reloading starts a new exploration.

The HUD reports the current room, nearby interactions and six-file discovery progress. Native dialogs preserve Escape dismissal and focus restoration. Research and VM Center stations highlight their specific topics. Reduced motion freezes ambient animation and the avatar’s idle/walk animation without disabling movement.

### Classic Pong

Pong is played only on the **bedroom PC**. Enter the district, walk right along the hallway and up through the last doorway into the upper-right bedroom, then approach the computer to the left of the bed. When **Play Pong on PC** appears, press E/Enter, tap Interact, or click/tap the nearby PC. There is no header or journal shortcut. The PC opens an enlarged pixel-font game window. You control the left paddle against a speed-limited computer opponent; the first to seven points wins. Start/Serve launches each ball, Pause/Resume freezes the match, and Restart resets it. Move with W/S or ↑/↓, move the mouse over the court, drag on the court, or hold its on-screen ▲/▼ buttons. Space on the court serves or pauses; Escape or Close exits. Switching tabs or losing window focus pauses the match and requires an explicit resume.

Exploration and Danial’s movement pause while the arcade is open; closing restores focus to the world canvas at the same position beside the PC. Reopening starts a new match. Pong does not add a portfolio discovery, contact a server or change Danial’s schedule. Reduced motion suppresses decorative animation while keeping the actual game playable.

## Content and fallbacks

Public project URLs are preserved. VM Center Inventory remains an internal university tool with no public repository. Undisclosed SDN research stays confidential. Complete project descriptions, technologies and notes are present in the initial HTML, not dependent on an API or script.

Jupiter ERP & BI is presented as a company-specific foundation built on MOBIC, not a packaged product. Its description is grounded in the supplied development worktree's README, ERP scope guide, frontend module catalog, API routes, and dependency manifests. The entry is marked active development because module integration and deployment verification are ongoing. No public source link is supplied; the card uses the existing note-only convention. Keep this entry synchronized across `src/portfolio-data.js`, both HTML views, and the profile README.

With JavaScript disabled, the homepage exposes the complete readable file archive and a route to `portfolio.html`. The readable portfolio’s native mobile menu and project-detail disclosures work without JavaScript; project filtering is progressive enhancement.

## Local preview

Requirements: Node.js 20+ and Python 3.

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Open `http://127.0.0.1:4173/` for the game, `/portfolio.html` to read, or `/office.html` for the compatible game entrance. Use HTTP rather than `file://` for ES modules. Relative asset links support repository-subpath hosting such as GitHub Pages.

## Verification

```sh
npm run test
npm run check
```

Tests cover route/asset safety, static content fidelity, editorial filters, start/pause/resume and journal state, dialogs/topic focus/discoveries, camera bounds, world collisions, station reachability, deterministic artwork and reduced-motion rendering. Browser QA separately exercises desktop/tablet/phone layouts, including 320px, keyboard and touch gameplay, file navigation, native dialog focus, motion preferences and JavaScript-disabled fallback.

## Editing

- Game shell and fallback archive: `index.html`.
- Game frames, HUD, journal, dialogs and responsive rules: `office.css`.
- Game bootstrap, camera and pointer-to-world mapping: `src/office.js`.
- Shared room/scenery/collision/station data: `src/world.js`.
- Pixel studio artwork: `src/renderer.js`; avatar artwork/walk cycle: `src/sprite.js`.
- Dialogs, journal, start/resume, location and discoveries: `src/ui.js`.
- Readable portfolio content and presentation: `portfolio.html`, `styles.css`, `src/main.js`.
- Complete project metadata: `src/portfolio-data.js`. Keep both initial HTML archives synchronized with descriptions, technologies, exact URLs and internal-project notes; regression tests check fidelity.

Local verification does not deploy, commit or push anything.
