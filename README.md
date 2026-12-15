# Lemmings · SNES Asset Explorer

Open [the viewer on this Mac](http://localhost:5192/) or use the Network URL printed by Vite from another device on the same LAN. The viewer starts on the US 1.1 release when available.

## Running locally

Use Node.js 22.12 or newer and npm. Run `npm ci` once after a fresh checkout, then `npm run dev`. The development server listens on all interfaces, with port 5192 preferred.

Vite discovers `game/*.smc`. **Anyone who can reach the server can retrieve those ROMs.** Use a trusted network. A production build also includes copies of those whole files in `dist/`. For a private collection, keep the files outside the project and use **Open ROM** or drag and drop. Files selected that way stay in the browser tab.

The browser reads one original ROM at a time and builds the library in memory. There is no extraction step. It accepts a 1 MiB Lemmings image with an optional 512-byte copier header. Both .smc and .sfc work through the file picker. The six supplied images cover US 1.0, US 1.1, Europe, Japan and two modified dumps. The European [b1] and Japanese [h1C] files have checksums that differ from their headers. The viewer flags these and leaves the files untouched.

## Exploring the collection

- Press **/** to search by name, group, code or hexadecimal file offset. Use **?** for shortcuts. Stars are saved in browser storage by ROM checksum.
- Open a stage to inspect the full map, toggle terrain, objects and steel, and play its single-player music. Drag to pan, double-click to zoom, or use the zoom buttons. The grid switches from eight-pixel tiles to individual pixels at high magnification. PNG export uses native resolution with the active layers.
- Use the arrow keys to browse adjacent entries. Pause a sprite to scrub through its frames or inspect a mask. Press **Esc** to close.
- Click an audio entry to play it. Its information button opens the source data. Samples can be slowed down, looped and exported as 32 kHz mono WAV files. Music and effects run the ROM's SPC700 driver in a worker. Waveform thumbnails preview the beginning of each track.
- Open **ROM inspector** for the header, checksum, all 32 banks and a hex dump. Enter a file offset to start a 32 KiB window anywhere in the ROM. Change the tile width, palette and bit depth to inspect unclassified bytes. Compressed streams and executable code may look like noise in this view.

## Coverage and interpretation

| Library | Decoded entries |
| --- | --- |
| Levels | 120 standard, 5 Sunsoft and 20 two-player stages. Several share layouts. The US and European images have 109 layouts including 5 unlisted. Japan has 105 including 1 unlisted. |
| Sprites | 28 action and direction sets with masks, 102 cinematic poses grouped into 15 sequences, and 57 level object records |
| Terrain | 273 pieces in five styles and four special landscapes |
| Graphics and palettes | 72 screens, overlays and sheets, plus 66 palette entries |
| Text | Level names, access codes, interface strings, sound test labels, credits and messages. US 1.1 has 460 entries. |
| Audio | 28 tracks, 46 effect entries including pitch commands and a bank variant, and 83 BRR records including 5 absent from the sample directories |

Unlisted means no reference was found in the corresponding stage or sample directory. Other code may still use the data. A catalog entry can represent several frames or share data with another entry. The catalog cannot establish that every unused resource has been identified.

Stage names, track labels and text come from the ROM. Descriptive names and pose groupings are editorial. Sprite timing is for inspection. Some sheets use a representative palette and some object layers are approximate. The two interface backdrop sheets have uncertain interpretation. The decorative header combines decoded sprites and terrain with a generated sky.

Effect previews select a bank for each command. The game can reuse commands across banks. The emulated DSP omits hardware echo. Raw BRR playback uses the source rate, so pitch and duration can differ from an instrument in a song.

## Source notes

Offsets are hexadecimal and omit the copier header. The detail view also shows the corresponding LoROM bank and address. For a composite asset the source can identify a directory entry or the first compressed block. The bytes panel usually shows a short excerpt. Use the inspector for surrounding bytes.

| File offset | Data |
| --- | --- |
| `010000` | 45 pointers to compressed cinematic graphics and maps |
| `040000` | Publisher graphics directory |
| `0454C7` | Track directory |
| `0455E5` | SPC program pointer followed by effect bank descriptors |
| `084000` | Interface, object and terrain palettes |
| `08C580` | 145 stage records of 48 bytes each |
| `090000` | Length-prefixed layout records |

[rom.js](src/rom.js) handles LZSS, cinematic transposition, planar graphics, animation transfers and map composition. [audio.js](src/audio.js) reconstructs the sound RAM uploads and decodes BRR blocks. [library.js](src/library.js) indexes the results. The APU, SPC and DSP implementation is adapted from [SnesJs](https://github.com/angelo-wf/SnesJs) by angelo_wf under the [MIT license](src/vendor/LICENSE.txt).

## Verification

`npm test` exercises the supplied ROMs, validates layouts and artwork, tests copier headers and checks that every music and effect preview generates audio on US 1.1. `npm run build` creates the Vite production build. With the server running and Playwright Chromium installed, `npm run check` exercises desktop and mobile workflows. Set `VIEWER_URL` to test a different address, `CHROMIUM` to supply a browser executable, or `SCREENSHOTS` to save screenshots in an existing directory.
