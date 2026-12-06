# Implementation notes

The project began with a single question. If gravity fell by half, would Hajimi clear a 1.04 m wall? The implementation grew around that experiment so an author could change the physics and see which parts of the story needed revision.

## 1. Solve and compare two worlds

The jump solver treats the feet as a point mass under uniform gravity. It computes when that point reaches each edge of the wall, evaluates the height at both edges and finds the first collision or landing. The default launch speeds are 3 m/s horizontally and 4 m/s upward. The wall starts 1.25 m from takeoff and is 0.25 m wide. Holding those values fixed makes Earth and the trial planet comparable.

This distinction affects the story. At 0.75 Earth gravity the unobstructed peak is about 1.087 m, but the feet reach the front edge at about 1.028 m and strike it. Recording the contact event lets the animation stop there. Ranked comparison cards can still show an explicitly labeled unobstructed metric.

## 2. Keep the simulation and the edit in a project document

WhatIfSpec combines the question, inputs, sources, assumptions and scenes with derived worlds, events and a media timeline. The synchronization pass rebuilds derived fields after an edit. A wall drag during a trial changes the physical setup. A title drag changes the author's layout. The renderer maps physical event times into each scene's media time so scrubbing, highlighting and narration can follow the same cut.

The browser takes snapshots for undo and redo and autosaves revisions through the local server. The server serializes saves, checks the supplied revision and replaces the project file after writing a temporary file. This protects edits when two windows open the same project.

## 3. Add formulas and editable illustrations

The pendulum example generalized the two-world comparison to a single-variable formula. The expression interpreter tracks units through arithmetic and functions, recalculates reference cases and samples 121 positions across the declared interval. Those checks cover the supplied examples and sample positions. Assumptions and source locations document where a model applies.

Fantasy scenes use editable drawing layers in the same timeline. Each layer specifies geometry, color, position and motion. A scene can reuse the Hajimi character, construct an object from polygons, or animate shapes between positions. Formula projects can combine scientific template scenes with illustrated story scenes, as in the milk-rain project.

## 4. Integrate model editing

The web assistant and a repository coding agent share an authoring skill. The server provides the active IDs, inputs and recent completed turns to the CLI. It requests a structured response and validates the result against the current project. The browser can apply a batch of changes, render the proposed scene and roll back a failed edit. A retry can include a diagnostic from the failed rendering. One undo step covers the successful batch.

## 5. Share a story and render a fixed film

The HTML publisher bundles the viewer, renderer and a project snapshot with esbuild. The MP4 exporter rounds cumulative scene boundaries to frames, captures the same renderer with Playwright and schedules narration on those frame boundaries. FFmpeg encodes and muxes the streams. FFprobe checks the resulting frame count and audio duration. A Pillow layout turns selected frames into a captioned storyboard.

The English edition includes the five earlier interactive films. Each film exposes its scene boundaries, default narration and a function that draws a given time. This lets the same capture and audio pipeline produce the English MP4s while preserving each film's original calculations and interactive controls. The storyboard generator is packaged with the studio so a single checkout contains the export tools.

## Research context

The original research question was whether parameter-driven stories help readers predict an unfamiliar outcome. The implementation supports comparisons between a fixed video and an interactive story. Learning transfer, authoring time and cognitive load are outcomes for a future user study.
