# Roadmap

## Status legend
- `[ ]` Not started or not verified
- `[~]` In progress
- `[x]` Implemented and verified with appropriate checks
- `[!]` Blocked

**Initial status:** every item is unverified until the repository is inspected. A mock-up or plan alone does not count as implementation.

## Phase 0 — Repository audit
- [x] Inspect source, README, dependency manifests, environment examples, and deployment config.
- [x] Identify framework, language, package manager, backend, database, and storage.
- [x] Run existing install, lint, type-check, test, and build commands.
- [x] Separate implemented features from mocks, placeholders, and unfinished work.
- [x] Gather representative CAD files and known dimensions.
- [x] Record baseline, gaps, and verified setup instructions.

**Exit criteria:** reproducible setup and a repository-grounded feature/status map.

## Phase 1 — Scale-accurate 2D foundation
- [x] Select initial CAD format (DXF recommended).
- [x] Parse supported entities and preserve source layers/references.
- [x] Preserve original uploads and source units.
- [x] Detect units where possible; visibly flag unknown units.
- [x] Implement known-distance calibration.
- [x] Implement world/screen transforms, pan, zoom, fit, and selection.
- [x] Add layer visibility/locking and accurate measurement.
- [x] Report unsupported entities and uncertain units.
- [x] Add unit-conversion and geometry fixture tests.
- [x] Verify save/reopen preserves scale.

**Exit criteria:** a representative plan imports and measures correctly before and after save/reopen and viewport changes.

## Phase 2 — Editable building model
- [ ] Create/edit walls, openings, floors, and generic obstructions.
- [ ] Store height, thickness, base elevation, material, and relevant attributes.
- [ ] Separate imported geometry from user-created elements.
- [ ] Add snapping, validation, undo/redo.
- [ ] Test geometry edits and persisted attributes.

**Exit criteria:** editable building elements coexist with the original drawing without corrupting source data.

## Phase 3 — Configurable component catalogue
- [ ] Define categories, versioned schemas, defaults, and validation.
- [ ] Implement definitions and project instances.
- [ ] Add placement, rotation, mounting height, and orientation.
- [ ] Add symbols and a properties panel.
- [ ] Seed APs, routers, switches, racks, cameras, and outlets.
- [ ] Define schema migration behavior and tests.

**Exit criteria:** adding a device type does not require rewriting the core editor.

## Phase 4 — Wi-Fi estimates
- [ ] Select/document initial propagation model and supported bands.
- [ ] Configure AP radio and antenna assumptions.
- [ ] Add material attenuation.
- [ ] Generate adjustable-resolution heatmap.
- [ ] Display estimated signal values and assumptions.
- [ ] Cache by geometry/component/settings revision.
- [ ] Test known layouts and compare with field measurements where available.
- [ ] Clearly label results as estimates.

**Exit criteria:** repeatable estimates respond appropriately to changes in devices, walls, and settings.

## Phase 5 — CCTV planning
- [ ] Configure camera field of view, height, and orientation.
- [ ] Render 2D coverage sectors.
- [ ] Intersect views with plan geometry and flag obvious obstructions.
- [ ] Support manufacturer data or explicit lens inputs.
- [ ] Define target-plane and mounting-height assumptions.
- [ ] Test angles, orientation, and obstruction cases.
- [ ] Distinguish estimated visibility from verified identification quality.

**Exit criteria:** camera coverage is understandable and its assumptions are documented.

## Phase 6 — Network and cabling
- [ ] Add cable paths and measured segment lengths.
- [ ] Store cable type, allowance, endpoints, and notes.
- [ ] Place racks, switches, patch panels, and outlets.
- [ ] Associate ports and cable endpoints.
- [ ] Generate device and cable schedules.
- [ ] Test route lengths and endpoint consistency.

**Exit criteria:** a project can produce traceable device and cable schedules.

## Phase 7 — Field survey records
- [ ] Add location-linked notes, observations, timestamps, and status.
- [ ] Support validated photo attachments.
- [ ] Record installation state and verification results.
- [ ] Filter unresolved issues and survey status.
- [ ] Test attachment access and project isolation.

**Exit criteria:** field observations remain linked to plan locations and devices.

## Phase 8 — Reports and exports
- [ ] Export plan image/PDF with scale, legend, and units.
- [ ] Export component inventory and settings.
- [ ] Export cable schedules and survey issues.
- [ ] Include analysis assumptions, timestamp, and revision in reports.
- [ ] Evaluate CAD export separately from PDF/image export.
- [ ] Test large plans, pagination, and unit consistency.

**Exit criteria:** deliverables are readable, traceable, and do not overstate simulation accuracy.

## Phase 9 — Advanced capabilities
- [ ] Evaluate calibrated PDF/raster imports.
- [ ] Decide whether licensed DWG support is justified.
- [ ] Evaluate multi-floor and vertical relationships.
- [ ] Evaluate 3D and height-aware analysis.
- [ ] Consider calibrated propagation and manufacturer-specific libraries.
- [ ] Consider collaboration/version history only when justified.
- [ ] Add integrations after project/component APIs stabilize.

**Exit criteria:** each advanced feature has a use case, feasibility decision, and acceptance criteria.

## Cross-phase quality checklist
- [ ] Unit and geometry tests run in CI.
- [ ] Fixtures cover unknown units and unsupported entities.
- [ ] Authorization is enforced server-side.
- [ ] Uploaded files are validated and resource-limited.
- [ ] Migrations and backups are documented.
- [ ] Analysis runs store inputs, assumptions, and algorithm version.
- [ ] Large plans remain responsive on target hardware.
- [ ] Errors are actionable and do not leak secrets.
- [ ] Essential editor actions support keyboard/accessibility needs.
- [ ] Documentation reflects actual behavior.

## Recommended order
1. Audit the existing repository.
2. Stabilize import, calibration, units, and measurement.
3. Add editable walls/materials and configurable components.
4. Implement Wi-Fi and CCTV as separate analysis modules.
5. Add cabling, field records, and exports.
6. Consider 3D and advanced integrations after the 2D workflow is reliable.
