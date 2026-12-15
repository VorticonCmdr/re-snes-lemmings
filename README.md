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
- Open **Discoveries** to filter by the evidence for each find. **Unplaced** shows the stage count and whether a piece occurs in an unlisted layout. **Unlisted** includes a separate demo label script, layouts and samples.
- In **Instruments** or **Sound effects**, click the information button to audition different pitches or select an alternate bank where available. The details list the source offsets for each music preset.
- Open **ROM inspector** for the header, checksum, all 32 banks and a hex dump. Select any bank or expand **Browse source ranges** to jump to a region. Expand **Independent scan** to inspect possible false matches separately. Enter a file offset to start a 32 KiB window anywhere in the ROM. Change the tile width, palette and bit depth to inspect unclassified bytes. Compressed streams and executable code may look like noise in this view.

## Coverage and interpretation

| Library | Decoded entries |
| --- | --- |
| Levels | 120 standard, 5 Sunsoft and 20 two-player stages. Several share layouts. The US and European images have 109 layouts including 5 unlisted. Japan has 105 including 1 unlisted. |
| Sprites | 171 entries including 28 action and direction sets with masks, 57 level object records, 102 cinematic poses in 15 editorial groups, 42 stored pose lists, publisher sprites, title blinks, scene props, effects and stencils |
| Terrain | 273 pieces in five styles and four special landscapes |
| Graphics and palettes | 110 screens, overlays and sheets, plus 73 palette entries |
| Text | Level names, access codes, interface strings, sound test labels, credits and messages. US 1.1 has 466 entries. |
| Audio | 28 tracks, 43 instrument presets, 49 effect entries and 83 BRR records including five absent from the sample directories |

The US 1.1 library has 1,450 entries. **Discoveries** cross-references 229 of these (225 in Japan). These counts include different views of the same underlying bytes. A record absent from one directory could still be used by other code. The following file offsets refer to US 1.1.

- **Demo selection layout** at `00ECE0` contains eight positioned labels after the staff roll terminator. The nine scene pointers skip it. The original spelling is “OPENNING DEMO”. In-game access is unconfirmed. Another string, “NEW LEVEL ...” at `00EDBD`, belongs to the same directory but appears in neither script.
- **Unplaced** covers 11 terrain pieces and four arrow definitions in US 1.1. Fire 37, 41 and 52 occur only in unlisted layouts. The remaining 12 have no placements in any decoded layout. All five standard terrain sets use every decompressed plane byte in at least one piece definition.
- **Extra codes** shows the final 25 strings from a 150-entry table. The password comparison loop checks 125 entries. The extra strings have no verified unlock function.
- **Animations** includes the 52-frame particle trajectory table, separate skill effects, terrain removal masks, 14-frame two-player markers, assembled publisher sprites and the three title blinks. The second half of the title tile map contains a separate settings and sound test menu.
- **Pose lists** preserves repeated frames and groups shared pointers. The 70 pointers (69 in Japan) lead to 42 distinct start positions. Each preview ends at the next distinct start or the end of the pose data. Game routines may use only part of a list.
- **Instruments** groups six-byte records by sample location, envelope, gain and tuning. Tim2 slot 17 at `0461D0` falls beyond the declared instrument upload and repeats a preset used elsewhere. For isolated playback the viewer copies the selected record into the variable-pitch slot of a private emulated APU. Commands `40–AF` select 112 pitches for three distinct effect sample sources. Alternate bank combinations are exploratory.

Stage names, track labels and text come from the ROM. Descriptive names and some pose groupings are editorial. Sprite timing is for inspection. Some sheets use a representative palette and some object layers are approximate. The decorative header combines decoded sprites and terrain with a generated sky. The emulated DSP omits hardware echo. Raw BRR playback uses the source rate, so pitch and duration can differ from an instrument in a song.

## What remains uncertain

The ROM map accounts for storage regions, not the percentage of assets found. Code and data tables can contain embedded resources. Large asset regions include headers and directories. Gaps composed entirely of `00` and `FF`, or at least 85% of those bytes over 64 bytes or more, are marked as likely padding. Other gaps are left unclassified.

| Edition | Unclassified bytes | Inclusive file ranges |
| --- | ---: | --- |
| US 1.1 and Europe | 56 | `0840C8–0840FF` |
| US 1.0 | 176 | `057F88–057FFF`, `0840C8–0840FF` |
| Japan | 28,197 | `03B1C1–03FFFF`, `0840C8–0840FF`, `08E0B0–08FFFF`, `0A71A2–0A71FF` |

Run `npm run audit:rom` for every file under `game/`, or pass individual files after `--`. The same [scan](src/scan.js) runs in the viewer. It examines every possible start offset for the layout and BRR record formats. Layout matches require valid piece and object references, a hatch and an exit. Sample matches require the observed silent first block, loop flags, end marker and padding. It also checks gaps for cinematic and LZSS streams of known expanded sizes, excluding candidates with 70% or more `00` and `FF` bytes. Other formats, unusual record shapes and assets embedded in code may escape these checks.

All six files yield every indexed layout and sample, with no additional layout matches. US and European images have a BRR-shaped sequence at `03D1AC` that decodes to 32 samples with a peak of only 0.0061% of full scale. Each Japanese image has 11 overlapping or isolated matches for a 480-byte cinematic sheet. The previews show stripes and noise in patterned gaps. All these matches are inspectable in the ROM inspector and excluded from asset counts.

## Source notes

Offsets are hexadecimal and omit the copier header. The detail view also shows the corresponding LoROM bank and address. For a composite asset the source can identify a directory entry or the first compressed block. The bytes panel usually shows a short excerpt. Use the inspector for surrounding bytes.

| File offset | Data |
| --- | --- |
| `00451F` | Skill bar map (US 1.1) |
| `004B14` | Particle positions (US 1.1) |
| `0070D9` | Title eye positions, base tiles and timers (US 1.1) |
| `010000` | 45 pointers to compressed cinematic graphics and maps |
| `040000` | Publisher graphics directory |
| `0454C7` | Track directory |
| `0455E5` | SPC program pointer followed by effect bank descriptors |
| `084000` | Interface, object and terrain palettes |
| `08C580` | 145 stage records of 48 bytes each |
| `090000` | Length-prefixed layout records |

[rom.js](src/rom.js) handles LZSS, cinematic transposition, planar graphics, animation transfers and map composition. [audio.js](src/audio.js) reconstructs the sound RAM uploads and decodes BRR blocks. [recovered.js](src/recovered.js) assembles the supplementary sequences and interface elements. [audit.js](src/audit.js) tracks storage regions. [library.js](src/library.js) indexes the results. The APU, SPC and DSP implementation is adapted from [SnesJs](https://github.com/angelo-wf/SnesJs) by angelo_wf under the [MIT license](src/vendor/LICENSE.txt).

## Verification

`npm test` exercises the supplied ROMs, validates layouts and artwork, tests copier headers and checks that every default music, instrument and effect preview generates audio on US 1.1. `npm run build` creates the Vite production build. With the server running and Playwright Chromium installed, `npm run check` exercises desktop and mobile workflows. Set `VIEWER_URL` to test a different address, `CHROMIUM` to supply a browser executable, or `SCREENSHOTS` to save screenshots in an existing directory.
