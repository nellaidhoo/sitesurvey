# CAD-Based Site Survey, Wi-Fi & CCTV Planning

## Overview
This application is intended to import CAD drawings into a scale-accurate workspace for network and security planning. Users should be able to calibrate drawings, model walls and obstacles, place configurable equipment, estimate Wi-Fi/CCTV coverage, plan cables, and export survey deliverables.

**Status note:** These documents describe a target design. They do not assert that features already exist. Audit the repository before marking any roadmap item complete.

## Product goals
- Import CAD plans, scanned plan images, and drone orthomosaics and preserve real-world dimensions.
- Support metres, millimetres, feet, and inches.
- Calibrate drawings when source units are missing or unreliable.
- Inspect and manage CAD layers.
- Create walls and building elements with height, thickness, material, and attributes.
- Place configurable access points, routers, switches, racks, cameras, outlets, and obstacles.
- Estimate Wi-Fi coverage and CCTV field of view with visible assumptions.
- Plan cable routes and record field-survey notes.
- Save, reopen, and export projects.

## Suggested technology direction
Choose the stack after auditing the existing repository. If suitable, React + TypeScript is a reasonable UI option; evaluate Canvas/WebGL rendering libraries against drawing size, text, hit-testing, and performance needs. Keep geometry logic independent of the renderer. Use DXF as the initial CAD format, PNG/JPEG/WebP for raster plan images, and assess DWG licensing separately. A relational database such as PostgreSQL can store structured project data, while original drawings and exports can use file/object storage.

## Installation and setup
The actual framework, package manager, environment variables, and database are not specified here. First inspect the repository's dependency manifest, lockfile, environment example, and existing scripts.

1. Install the runtime and package manager required by the repository.
2. Install dependencies using the command compatible with its lockfile.
3. Configure required environment variables using the documented example file.
4. Start required database or supporting services.
5. Run migrations/seeds only if defined by the project.
6. Start the development server using the existing package script.
7. Run available lint, type-check, test, and build commands.

Do not invent commands or environment variables. Replace this checklist with verified, project-specific instructions after the repository audit.

## First milestone
1. Import a representative DXF.
2. Detect source units when available; warn when units are unknown.
3. Calibrate using a known distance.
4. Preserve source geometry and layer names.
5. Add pan, zoom, fit-to-drawing, selection, layer visibility, and accurate measurement.
6. Save and reopen while preserving geometry and calibration.
7. Add fixtures and tests for unit conversion and known dimensions.

## Engineering accuracy
- Store geometry in a canonical unit (metres recommended); convert at boundaries.
- Separate world coordinates from screen pixels.
- Record source units, calibration factor, method, and uncertainty.
- Never silently guess unknown units or rescale source geometry.
- Distinguish imported entities, user edits, and derived overlays.
- Make analysis assumptions visible. Coverage results are estimates unless validated against field measurements and appropriate manufacturer data.

## AI-assisted component specifications

Custom components can be pre-filled from manufacturer/model data using an optional AI lookup.

- **Provider:** Gemini API (Google AI Studio), with optional Google Search grounding. The default
  model is `gemini-3.5-flash-lite`; retired 2.5-era model IDs in saved settings are migrated
  automatically. Current alternatives are listed in **AI Settings**.
- **Key handling:** the user supplies their own Gemini API key in **AI Settings**. It is kept in
  memory for the session and only written to `localStorage` if the user explicitly chooses
  "Remember in this browser". The key is never written into project files, exports, or logs.
- **Server route:** browser requests go through `POST /api/ai/component-specs`, which validates
  input, applies a per-session rate limit, calls Gemini with a 45-second timeout, and returns a
  normalized result. The key is forwarded in a request header and is not stored server-side.
- **Grounding fallback:** Google Search grounding is unavailable on the free tier for Gemini 3+
  (the API returns `429`). When the grounded request fails, the route retries without the search
  tool so the lookup still returns model knowledge. The result then carries an explicit warning
  and no source links, so every field must be verified manually. A billed Gemini project enables
  grounded results with citations.
- **Review required:** extracted values are proposals. The UI shows per-field confidence, source
  links, warnings, and fields that need manual entry. Nothing is saved until the user reviews the
  form and clicks **Create & Save Component**.
- **Validation:** the server rejects implausible or out-of-range values (for example FOV outside
  `1–360°`, negative range, or non-integer port counts) and marks those fields for manual entry.
  Ambiguous or conflicting values are returned as `null`, not guessed.
- **Provenance:** saved custom definitions include optional `specProvenance` metadata (provider,
  model, lookup time, source URLs, per-field confidence, warnings, and manual fields). Older
  project files without this field still load normally.
- **Caching:** successful lookups are cached in `localStorage` for 30 days (partial/not-found for
  1 day) keyed by normalized manufacturer, model, category, model ID, and prompt version. The
  **Refresh** action bypasses the cache. API keys are never part of the cache key or value.

AI-extracted specifications remain planning estimates. Always verify them against the current
manufacturer datasheet before relying on them for a survey.

## Image import and scale calibration

Plan scans and drone orthomosaics can be imported alongside DXF drawings.

- **Formats:** PNG, JPEG and WebP. Images are decoded in the browser, downscaled to a
  maximum of 4096 px on the longest edge, and embedded as a compressed data URL so the saved
  `.siteplan.json` remains portable without a separate asset server.
- **Placement:** each image has a world-space centre, width, height and rotation. The import dialog
  accepts an approximate width in metres; the aspect ratio is preserved from the pixel dimensions.
- **Calibration:** after import the **Calibrate** tool is selected. Click two points whose real-world
  distance is known, enter that distance, and the raster placement and vector entities are scaled
  together. The applied factor, reference points, known/measured distances and timestamp are stored
  as `calibration` provenance on the raster and written into the project file.
- **Persistence:** raster metadata, opacity, visibility and embedded image data live in
  `floor.rasters`. Saving a project now also writes calibrated vector entities and extents back into
  the source drawing, so calibration survives close/reopen.
- **Drone photos:** an orthomosaic is treated as orthographic and is suitable for two-point
  calibration. A single oblique photo has perspective distortion; the import dialog allows it but
  records a warning and distances should be treated as approximate. Full four-point perspective
  correction and PDF page rasterization are later work.

## Wall drawing and editing

Walls are drawn with the **Wall** tool and can be corrected without redrawing.

- **Right-angle toggle:** the wall banner has a **90°** toggle. When on, the rubber-band endpoint
  snaps to the nearest horizontal or vertical axis from the current start point, making orthogonal
  rooms quick to draw. When off, walls follow the cursor freely.
- **Typed length:** after clicking a start point, type a length and press **Enter** to draw a wall of
  exactly that length in the current direction (including the right-angle constraint when enabled).
  Digits typed on the canvas build the value; **Backspace** edits it. Walls chain continuously from
  the new endpoint.
- **Node editing:** select a wall, then drag either endpoint handle to reshape it. Connected wall
  corners within 1 mm move together, and endpoints snap to existing drawing/wall vertices. The wall
  keeps its material, thickness, and height.
- **Material and height:** the wall banner sets the material and default height for newly drawn
  walls; an individual wall's height remains editable in the wall properties panel.

## Undo and redo

- **Undo:** `Ctrl+Z` (or `Cmd+Z` on macOS), or the header **Undo** button.
- **Redo:** `Ctrl+Shift+Z`, `Ctrl+Y`, or the header **Redo** button.
- History covers DXF/image imports, calibration, walls, components, custom component definitions,
  measurements, and survey-sheet details.
- Continuous gestures such as dragging a wall node, typing a dimension, or moving a raster opacity
  slider are grouped into one undo step once the gesture settles.
- Starting a new edit clears the redo branch. **New** and **Open** start a fresh history; text fields
  keep their native undo while focused.

## Survey sheet preparation

The print dialog includes editable **sheet title**, **surveyor name**, **company**, **registration /
licence number**, contact details, and **sheet notes**. These fields are stored in
`project.metadata.sheet`, so they are saved with the `.siteplan.json` file and restored when the
project is reopened. Only the finished survey sheet is printed; the dialog controls and app
toolbars are excluded from print output.

## CAD strategy
- **DXF first:** support entities found in actual target drawings; report unsupported entities rather than silently dropping them.
- **Raster images:** support plan scans and orthomosaics with known-distance calibration before reporting real-world measurements.
- **PDF:** render pages to a raster in a later phase, then reuse the same calibration and placement model.
- **DWG:** choose a licensed SDK or controlled conversion workflow after evaluating cost, compatibility, privacy, and deployment.

## Security and quality
Treat uploaded drawings as untrusted input. Validate type and size, limit parser resources, avoid executing embedded content or fetching external references automatically, enforce server-side project access controls, back up project data, and test malformed and unusually large files.

## AI-assisted development
Ask coding agents to inspect existing patterns before editing, propose small changes, add tests, run available checks, report exact results, and update documentation to reflect implemented—not merely planned—behavior.

## Documentation
- [ARCHITECTURE.md](./ARCHITECTURE.md) — domain model and system boundaries.
- [ROADMAP.md](./ROADMAP.md) — phased delivery plan and status tracking.

Add the actual project license before distribution and review the licenses of all CAD, rendering, geometry, and conversion dependencies.
