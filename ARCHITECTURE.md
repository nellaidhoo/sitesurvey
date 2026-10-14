# Architecture

## Purpose and status
This is a recommended target architecture for a scale-accurate CAD-based site survey, Wi-Fi, and CCTV planning application. It is not proof that the current repository implements these modules; audit the code before adopting or changing its design.

## Principles
1. Geometry and viewport rendering are separate.
2. Domain logic is independent of the UI.
3. Original CAD data remains traceable.
4. Analysis results are reproducible from saved inputs and assumptions.
5. Components are configurable through versioned definitions.
6. Approximation and uncertainty are clearly disclosed.

## Logical architecture
```mermaid
flowchart TD
    UI[Application UI and drawing workspace]
    APP[Project/editor application services]
    DOMAIN[Domain model: units, geometry, walls, components]
    IMPORT[CAD import and calibration]
    LIB[Component catalogue]
    ANALYSIS[Wi-Fi, CCTV, cabling analysis]
    STORE[Persistence and file storage]
    OVERLAY[Measurements and analysis overlays]
    EXPORT[Reports and exports]
    UI --> APP
    APP --> DOMAIN
    APP --> IMPORT
    APP --> LIB
    APP --> ANALYSIS
    APP --> STORE
    DOMAIN --> OVERLAY
    ANALYSIS --> OVERLAY
    DOMAIN --> EXPORT
    ANALYSIS --> EXPORT
    IMPORT --> DOMAIN
    LIB --> DOMAIN
```

## Responsibility boundaries
- **UI:** navigation, forms, dialogs, accessible controls.
- **Drawing workspace:** viewport transforms, hit-testing, selection, snapping, rendering, editing.
- **Domain:** units, geometry, walls, component settings, validation, project rules.
- **Import:** parsing, unit detection, layer mapping, calibration, diagnostics.
- **Analysis:** Wi-Fi, CCTV, cabling algorithms and assumptions.
- **Persistence:** project records, revisions, original files, analysis runs.
- **Export:** PDF/images/schedules without mutating the project.

## Technology choices
Prefer existing repository conventions where they meet the requirements. Candidate options include React + TypeScript, a Canvas/WebGL renderer, PostgreSQL for structured data, object storage for uploads/exports, and a tested geometry library behind a domain interface. Start with DXF. DWG support requires a separate licensing and deployment decision.

## Domain entities
- **Project:** ID, name, timestamps, schema version, coordinate/unit settings, access policy.
- **SourceDrawing:** original file reference, hash, format, source units, bounds, parser version, warnings.
- **GeometryEntity:** normalized geometry, source layer/handle/attributes, provenance, visibility and lock state.
- **Calibration:** selected points, known distance, derived scale, units, method, uncertainty, author and timestamp.
- **BuildingElement:** geometry, type, height, base elevation, thickness, material, RF/CCTV obstruction properties.
- **ComponentDefinition:** stable ID, category, manufacturer/model where known, versioned configuration schema and validation.
- **ComponentInstance:** definition reference, location, rotation, mounting height, orientation, overrides, installation notes.
- **AnalysisRun:** analysis type, algorithm version, input revisions, settings snapshot, status, diagnostics, and results reference.

## Coordinate and unit policy
Use one canonical internal unit (metres recommended). Preserve original source coordinates and units for traceability. Explicitly transform between source, canonical project, and screen coordinates. Zoom must never change geometry. Convert to display/export units only at boundaries. Unknown units require a visible calibration workflow. Test unit round-trips and tolerances.

## CAD import pipeline
1. Validate file type, size, and parser resource limits.
2. Store the original file and calculate a hash.
3. Parse into a staging representation.
4. Extract units, layers, bounds, entity types, blocks, and warnings.
5. Normalize supported geometry while preserving source references.
6. If units are unknown/unreliable, request two points and a known distance.
7. Preview calibration and geometry before commit.
8. Persist source, normalized entities, and calibration.
9. Show unsupported entities and transformations in an import summary.

Do not silently discard unsupported entities or silently apply uncertain scale.

## Editor design
Separate interaction tools from geometry operations. Candidate tools include selection, pan/zoom, fit, measure, calibration, drawing lines/polygons, wall creation, component placement, snapping, and layer management. Use spatial indexing and viewport culling for large drawings. Keep selection/hover state separate from persisted geometry; render analysis overlays separately. Consider undo/redo through domain commands or transactions.

## Configurable components
Each component definition should declare identity/category, schema version, defaults, validation constraints, display symbol/footprint, placement constraints, optional orientation, and supported analysis adapters. Instances store definition version and per-instance overrides. Migrations must not silently alter existing projects.

Initial categories: access points, routers, switches, racks, IP cameras, recorders, cable outlets, walls, doors, glass partitions, ceilings, and generic obstacles.

## Wi-Fi analysis
Inputs may include AP position/height, band, transmit power, antenna assumptions, plan geometry, material attenuation, and obstacles. Start with a documented distance/path-loss estimate, then add material-aware attenuation. Later consider calibrated propagation models. Outputs can include estimated RSSI and a heatmap. Show frequency, assumptions, model, resolution, and limitations; field measurements can support calibration.

## CCTV analysis
Inputs include camera position, height, azimuth, tilt, horizontal/vertical field of view, lens/sensor configuration, target plane, and obstructions. Start with a 2D field-of-view sector and plan intersection; later add line-of-sight, mounting-height, and pixel-density analysis. Use manufacturer data or explicit user inputs—do not infer precise camera optics from a model name alone.

## Cabling and field records
Potential data includes cable paths/lengths, cable category, endpoints, allowance, racks, switches, patch panels, outlet/port assignments, installation notes, photos, survey observations, and status. Route calculations should be traceable, and routes should not silently cross walls or obstacles.

## Persistence and reproducibility
Version project and component schemas. Store original files separately from normalized geometry. Record revisions and analysis assumptions/version. Invalidate cached results when relevant geometry, device settings, or assumptions change. Use background jobs for expensive work and expose progress, cancellation, and actionable errors.

## Security and performance
Limit file size, entity count, nesting depth, time, and memory. Do not run macros or automatically fetch external references. Enforce project access on every server operation. Use spatial indexes, batching, culling, and cached analysis for large drawings. Avoid recomputing expensive analysis on every pointer move.

## Testing
- Unit: conversions, calibration, coordinate transforms, geometry, validation.
- Import fixtures: known dimensions, unknown units, blocks, layers, malformed input, unsupported entities.
- Integration: import → calibrate → edit → save → reopen.
- Analysis: known layouts and expected results within a defined tolerance.
- End-to-end: placement, layer visibility, undo/redo, and export.
- Security/performance: malformed files, large drawings, access boundaries.

Record decisions for the CAD parser, renderer, geometry format, persistence, DWG strategy, and first coverage algorithms before committing to them.
