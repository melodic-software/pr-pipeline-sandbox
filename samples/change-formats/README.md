# One interface change in several formats

The same small change, shown in each format that a pull request could use, to
choose the clearest. Before, the Delete button of a list entry deletes at once.
After, it asks "Delete? Yes / No", and the entry then slides out. The real page is
[`page.html`](page.html); `?state=before` and `?state=after` choose its state.

## Sizes

`build.mjs` measures the files and writes this table.

<!-- sizes:start -->

| Format | Bytes | Width x height | Frames per second | Frames stored | Captured or drawn |
| --- | ---: | --- | --- | --- | --- |
| [PNG, before](before.png) | 17700 | 640 x 400 | Still | 1 | Captured |
| [PNG, after](after.png) | 21571 | 640 x 400 | Still | 1 | Captured |
| [Lossless WebP, before](before.webp) | 7338 | 640 x 400 | Still | 1 | Captured |
| [Lossless WebP, after](after.webp) | 9578 | 640 x 400 | Still | 1 | Captured |
| [MP4 (H.264)](recording.mp4) | 29754 | 640 x 400 | 25 | 115 | Captured |
| [WebM (VP9)](recording.webm) | 26780 | 640 x 400 | 25 | 115 | Captured |
| [Animated WebP](recording.webp) | 48630 | 640 x 400 | 25 | 30 | Captured |
| [GIF](recording.gif) | 95145 | 640 x 400 | 25 | 115 | Captured |
| [SVG with CSS animation](drawn-css.svg) | 3472 | 640 x 400 | Set by the viewer | None | Drawn |
| [SVG with SMIL](drawn-smil.svg) | 3773 | 640 x 400 | Set by the viewer | None | Drawn |
| [Playwright trace](trace.zip) | 604828 | None | Not a video | None | Captured |

<!-- sizes:end -->

- All moving captures last 4.6 seconds. The animated WebP stores equal neighboring
  frames once, for longer, so it holds fewer frames on the same time grid.
- The GIF and the animated WebP repeat without end. The SVGs play once, for 3.3
  seconds after they load, so they can be over before a reader scrolls to them.

## Captured stills

Both show the page after one click on the Delete button of Cheese.

| Before | After |
| --- | --- |
| ![Before, PNG: Cheese is gone at once and four entries are left.](before.png) | ![After, PNG: Cheese is still there and asks "Delete?" with a red Yes and a No button.](after.png) |
| ![Before, lossless WebP: Cheese is gone at once and four entries are left.](before.webp) | ![After, lossless WebP: Cheese is still there and asks "Delete?" with a red Yes and a No button.](after.webp) |

## Captured recordings

Playwright adds the mouse pointer to the recording. It is not part of the page.

### GIF

![GIF: a click on Delete turns the button of Cheese into "Delete? Yes No". A click on Yes slides Cheese out to the right, and four entries are left.](recording.gif)

### Animated WebP

![Animated WebP: a click on Delete turns the button of Cheese into "Delete? Yes No". A click on Yes slides Cheese out to the right, and four entries are left.](recording.webp)

### MP4 and WebM

GitHub removes a `<video>` tag from a README, so these are links:

- [MP4 recording: Delete asks "Delete? Yes No", then Yes slides Cheese out.](recording.mp4)
- [WebM recording: Delete asks "Delete? Yes No", then Yes slides Cheese out.](recording.webm)

## Drawn

These are drawings of the same steps, not captures. Each says so in the picture, in
its title and in its description.

### SVG with CSS animation

![Drawn SVG with CSS animation: Delete turns into "Delete? Yes No", then Cheese slides out and four entries are left.](drawn-css.svg)

### SVG with SMIL

![Drawn SVG with SMIL: Delete turns into "Delete? Yes No", then Cheese slides out and four entries are left.](drawn-smil.svg)

Under `prefers-reduced-motion` both show the still end state. SMIL cannot do that
by itself: a CSS rule in the file holds the end state over the SMIL animation.

## Playwright trace

[Trace of the same steps: opening the page, a click on Delete and a click on Yes.](trace.zip)
GitHub only offers it as a download. Open it with `npx playwright show-trace trace.zip`
or drop it on [trace.playwright.dev](https://trace.playwright.dev).

## What was tested

| Claim | How |
| --- | --- |
| Every file opens, and the table matches it | `build.mjs` decodes each picture and recording with ffmpeg, loads each SVG in Chromium and unpacks the trace |
| The lossless WebP files equal the PNG files | `build.mjs` compares every decoded pixel |
| The recordings show the question and the sliding entry | Seen in frames taken from each of the four recordings |
| The SVGs play, stop, and stay still under `prefers-reduced-motion` | Screenshots over time in Chromium 161 and Firefox 162, as an image and opened directly |
| GitHub removes `<video>` from a README but keeps it in a comment | The Markdown API of GitHub, in its modes `markdown` and `gfm` |

Not tested: Safari or any other WebKit browser, the GitHub mobile app, and how
GitHub itself plays these files in a pull request.

## Make all files again

```sh
node samples/change-formats/build.mjs
```

It needs Node 24, [Playwright](https://playwright.dev/docs/library) 1.64 or later with
Chromium, and [ffmpeg](https://ffmpeg.org) with `libx264`, `libvpx-vp9` and `libwebp`.
The variable `FFMPEG` names an ffmpeg that is not on the `PATH`. To get Playwright
without a change to the repository:

```sh
npm install --no-save playwright
npx playwright install chromium
```

Each run records anew, so the bytes of the recordings and the trace differ a little.
