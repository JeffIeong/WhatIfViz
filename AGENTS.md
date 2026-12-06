# Working on WhatIfViz with an agent

Start with the [module map and setup](README.md). The studio is browser JavaScript served directly by Node. A page refresh loads client-side edits. Restart the Node process after editing its imported modules.

## Choose the entry point

* **Change a saved story.** Open its WhatIfSpec in the studio. A scene's stable ID identifies it across reordering. Its index is the one-based position shown to the author. Use art layers for editable shapes and motion. See the [project authoring skill](.agents/skills/whatifviz/SKILL.md) for the same contract that the web assistant reads.
* **Change an original gallery film.** Find its page and scripts under [films/](films/README.md). Check the default run and at least one alternate input affected by the change. Rebuild its MP4 with the film's slug when artwork, timing or narration changes.
* **Extend a model.** Start with the calculation and events in the engine. Run the same inputs through the editor and the viewer. Formula projects store units, constants, a variable, a finite interval and reference cases. Update the source and assumptions when changing the interpretation.
* **Add an agent operation or layer.** Trace the JSON shape in the schema, validation in the agent, patch application in the studio and rendering in the engine. Add the operation to the shared authoring skill so the model can request it. Check save/reopen and undo as well as the first rendered frame.
* **Change model providers.** Keep provider credentials and tool calls in the server-side adapter. The caller uses the structured story or patches, evidence of a search call and inference metadata. The README describes the current request and response path.

## Checking a change

```sh
npm ci
npm test
node qa/english-ui.mjs
```

With the studio running, `node qa/editor-transaction.mjs` checks a multi-edit, a failed redraw, retry and undo using controlled responses. `QA_BASE` selects a different server URL. `node qa/fantasy-browser.mjs` runs a live model through creation, scene replacement, saving and standalone HTML. It uses the locally logged-in account. Set `QA_MP4=1` to exercise the video path as well. Chrome selection follows `CHROME_PATH`.

For a visual edit, use a specific scene, input and timestamp so another contributor can view the same frame. For a physics edit, record the input, units and expected event or value. For a model integration edit, distinguish the requested model from the model ID actually reported by the provider.
