# Interactive films

Open [the film gallery](./index.html) in a modern browser or choose **Film gallery** in WhatIfViz Studio. Each film runs locally. The English MP4 downloads contain a fixed run with the default settings. The interactive version recalculates the animation and captions when you change a setting. Spoken narration in the interactive version uses the English voices installed in the browser or operating system.

| Film | Try this | Default duration |
| --- | --- | --- |
| [Gravity](./gravity.html) | Set gravity to half the Earth value and replay the jump. Compare the time a ball takes to drop. | 44 s |
| [Moon Escape](./moon-escape.html) | Compare the orbits when Earth keeps 75%, 50% and 30% of its mass. | 42 s |
| [Earth Tunnel](./earth-tunnel.html) | Double the density or add drag. Watch the clock and compare successive turns. | 42 s |
| [Ant Size](./ant-size.html) | Switch between 10.2 mm and 10.3 mm. See when the balance tips toward the person. | 42 s |
| [Infinite Cats](./infinite-cats.html) | Add one pet at a time. Find the first doubling that exceeds the daily food supply. | 42 s |

## Rendering

Each HTML entry loads local, unbundled JavaScript from `assets/`. The Canvas drawing code is shared between the interactive page and the exported video. To capture frames with a browser, open an entry with its default settings, wait until `window.filmMetadata` exists and call `window.renderAt(seconds)`. Read the resulting 1280 × 720 Canvas frame. The metadata records the film ID, duration in seconds, scene start times and default English narration. Finished videos belong in `media/<film-id>.mp4`. The five gallery thumbnails are frames from their respective films.
