# WhatIfViz Studio

WhatIfViz is a local, browser-based animation editor. Change gravity and watch Hajimi jump again, plot a small-angle pendulum, or ask the model to redraw a scene. A story keeps its scientific inputs, artwork, timing and narration together in an editable WhatIfSpec project.

## Research project page

[Visit the WhatIfViz project page](https://jeffieong.github.io/WhatIfViz/) or open [docs/index.html](docs/index.html) locally after cloning. It includes a live gravity experiment, a narrated Studio walkthrough, five interactive films and a zoomable architecture figure. The page works without the Studio server. The static files under `docs/` can also be served from a GitHub Pages project path.

Run `node qa/project-page.mjs` with Chrome installed to compare all 51 gravity settings against the Studio solver and check the responsive layout, embedded films and video playback.

## Run the studio

Use Node.js 22 or later and npm. From the repository root run:

```sh
npm ci
npm start
```

Open [the studio](http://127.0.0.1:4178/). On Windows you can also double-click **Start-WhatIfViz.cmd**. To use another port, set `PORT` before starting the server. Project saves go to `projects/` and each export gets its own directory under `exports/`. Use the studio's JSON download and import controls to exchange editable projects.

**Try the editor.** Start a new story with the gravity-jump example. Drag the wall in the simulation or change the gravity ratio to 0.75. Inspect the front-edge event, select a scene and ask “Why does Hajimi hit the wall here?” Switch to editing and try “Color the trajectory in scene 4 green.” An edit can be undone as a group. The pendulum and lunar-sneeze starters demonstrate the formula and illustrated-story modes.

**Enable model authoring.** Install the Codex CLI on the server machine, run `codex login`, and check `codex login status`. The Node process invokes the CLI using the current account. Chat and edit settings are read from [agent/chat-settings.json](agent/chat-settings.json) at request time. Open the science model panel to inspect the sources and assumptions for a generated model. The bundled starters, manual editing, local simulation and HTML export work offline.

## Five original films

Open **Film gallery** in the studio or go to [the local gallery](http://127.0.0.1:4178/films/). The gallery and its interactive players can also be opened directly from [films/index.html](films/index.html) after cloning. Each MP4 records the default settings with English narration, captions and the musical score.

| Film | Experiment | English MP4 |
| --- | --- | --- |
| Half Gravity | Set the planet's mass and radius, then try the same jump again. | [44 s](films/media/gravity.mp4) |
| Moon Escape | Change how much mass Earth retains and follow the Moon's orbit. | [42 s](films/media/moon-escape.mp4) |
| Earth Tunnel | Change the density of an idealized planet and add drag to the fall. | [42 s](films/media/earth-tunnel.mp4) |
| Ant Size | Shrink a person at constant density and compare their mass with a water drop. | [42 s](films/media/ant-size.mp4) |
| Infinite Cats | Double the cat population and compare it with food and space. | [42 s](films/media/infinite-cats.mp4) |

The five films have their own interactive Canvas programs. The three starters under **New story** create editable Studio projects.

## Code map

| Module | What it implements | Technology and entry points |
| --- | --- | --- |
| Local service | Opens and saves projects, checks revisions, serves the studio and films, starts model and export jobs. | Node HTTP and filesystem APIs in [server.mjs](server.mjs). |
| Authoring interface | Canvas selection, parameter controls, timeline, narration, undo/redo, model chat and autosave. | Browser ES modules, DOM, Canvas 2D, Lucide and Web Speech. Start with [web/studio.js](web/studio.js), [web/common.js](web/common.js) and [web/edit-preview.js](web/edit-preview.js). |
| Story specification | Constructs jump, formula and fantasy projects. Recalculates worlds, event differences, captions, timeline and validation after edits. | Pure JavaScript in [engine/index.js](engine/index.js). |
| Simulation and charts | Calculates launch, flight and wall contact in both worlds. Parses single-variable expressions, checks units and reference values, and draws comparison charts. | [engine/physics.js](engine/physics.js), [agent/formula.mjs](agent/formula.mjs) and [engine/formula.js](engine/formula.js). |
| Artwork and animation | Renders scientific scenes and editable artwork. Layers have IDs, geometry, color, motion and transform overrides. Comparison cards reveal values in time order. | [engine/render.js](engine/render.js), [engine/scene-art.js](engine/scene-art.js), [engine/cards.js](engine/cards.js) and [engine/sceneTiming.js](engine/sceneTiming.js). |
| Model integration | Builds each request from the selected scene, current project and recent conversation. Invokes the CLI, parses the structured result, checks proposed edits and retries eligible drafts. | [agent/index.mjs](agent/index.mjs), [agent/cli.mjs](agent/cli.mjs), [agent/model.mjs](agent/model.mjs), [agent/schema.mjs](agent/schema.mjs) and [agent/story.mjs](agent/story.mjs). |
| Interactive export | Bundles the viewer, project and renderer into one HTML file. Viewers can change model inputs locally. | esbuild and [web/viewer.js](web/viewer.js). |
| Video and storyboard | Samples the Canvas at each frame, synthesizes speech per scene, aligns voice and picture, encodes H.264/AAC and lays out a storyboard. | Playwright, Chromium, Windows SAPI, FFmpeg/FFprobe and Python/Pillow in [video/](video/). |
| Film collection | Five authored experiments with interactive parameters, captions, English browser narration and downloadable video. | Independent HTML/Canvas players in [films/](films/README.md), with shared rendering hooks for exports. |

## Model requests and animation edits

A studio request goes through `POST /api/agent`. For an edit, the server assembles the instructions, current project, selected IDs, recent completed turns and computed results, then launches `codex exec` with the project's JSON Schema. Scientific creation can request web search. The CLI adapter records the search event and collects the final structured message. A proposed edit passes through project checks before the browser applies it to the current revision.

For example, the instruction “Make the trajectory in scene 4 green” can produce this element of the response's `patches` array. The studio supplies the actual scene ID in its request.

```json
{"op":"object","sceneId":"<scene-4-id>","objectId":"trajectory","key":"color","value":"#33bb66"}
```

For “Redraw scene 4 as milk raining into a bowl,” the model can return `replaceScene` with a title, duration, narration and `art.layers`. A milk drop can be a polygon with `motion: "move"` and a destination. The renderer interpolates its position at playback time. The editor applies the batch together, checks the rendered result for relevant visual changes and saves it with undo history in the current session. New drawing primitives or scientific solvers are changes to the engine source that a collaborating developer or coding agent can implement.

**Using a direct model API.** The integration point is the call to `runCodex` in [agent/index.mjs](agent/index.mjs). An API adapter would send the same task and schema using server-side credentials, map the response to `{data, searched, inference}`, carry through cancellation and distinguish actual search activity from citations in the text. The editor and renderer already consume this contract. Model availability, response times, tool support and billing depend on the provider. The shipped integration uses the local CLI.

## Export and development

For standalone HTML use the studio's preview or export control. To render narrated MP4s, use Windows with an English desktop speech voice, Chrome/Chromium, FFmpeg and FFprobe on PATH, and Python with Pillow (`python -m pip install Pillow`). Set `CHROME_PATH` to the Chrome executable and `WHATIF_PYTHON` to the Python executable if needed. Movies render at 1280 × 720 and 25 fps. To regenerate the five gallery MP4s, start the studio and run `npm run films:render`. To render one film, run `npm run films:render -- moon-escape`. Set `WHATIFVIZ_URL` when using a custom port.

Run `npm test` for the offline engine and model-contract checks. With Chrome installed, `node qa/english-ui.mjs` exercises the English studio and HTML export in an isolated workspace. See [AGENTS.md](AGENTS.md) for the change workflow and [the implementation notes](research-alignment.md) for the design history.

The RankedReveal comparison card and timing logic adapt [DataMagic](https://github.com/HKUSTDial/DataMagic) at revision `3a66365`. The storyboard layout adapts [what-if-animation](https://github.com/kelano86/what-if-animation) at `8092fb5`. Their notices accompany the [card code](engine/DataMagic-LICENSE.txt) and [storyboard code](video/BOARD-LICENSE.txt).
