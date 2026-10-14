# CAD-Based Site Survey, Wi-Fi & CCTV Planning

## Overview
This application is intended to import CAD drawings into a scale-accurate workspace for network and security planning. Users should be able to calibrate drawings, model walls and obstacles, place configurable equipment, estimate Wi-Fi/CCTV coverage, plan cables, and export survey deliverables.

**Status note:** These documents describe a target design. They do not assert that features already exist. Audit the repository before marking any roadmap item complete.

## Product goals
- Import CAD plans and preserve real-world dimensions.
- Support metres, millimetres, feet, and inches.
- Calibrate drawings when source units are missing or unreliable.
- Inspect and manage CAD layers.
- Create walls and building elements with height, thickness, material, and attributes.
- Place configurable access points, routers, switches, racks, cameras, outlets, and obstacles.
- Estimate Wi-Fi coverage and CCTV field of view with visible assumptions.
- Plan cable routes and record field-survey notes.
- Save, reopen, and export projects.

## Suggested technology direction
Choose the stack after auditing the existing repository. If suitable, React + TypeScript is a reasonable UI option; evaluate Canvas/WebGL rendering libraries against drawing size, text, hit-testing, and performance needs. Keep geometry logic independent of the renderer. Use DXF as the initial CAD format and assess DWG licensing separately. A relational database such as PostgreSQL can store structured project data, while original drawings and exports can use file/object storage.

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

## CAD strategy
- **DXF first:** support entities found in actual target drawings; report unsupported entities rather than silently dropping them.
- **PDF/raster later:** require known-distance calibration before reporting real-world measurements.
- **DWG:** choose a licensed SDK or controlled conversion workflow after evaluating cost, compatibility, privacy, and deployment.

## Security and quality
Treat uploaded drawings as untrusted input. Validate type and size, limit parser resources, avoid executing embedded content or fetching external references automatically, enforce server-side project access controls, back up project data, and test malformed and unusually large files.

## AI-assisted development
Ask coding agents to inspect existing patterns before editing, propose small changes, add tests, run available checks, report exact results, and update documentation to reflect implemented—not merely planned—behavior.

## Documentation
- [ARCHITECTURE.md](./ARCHITECTURE.md) — domain model and system boundaries.
- [ROADMAP.md](./ROADMAP.md) — phased delivery plan and status tracking.

Add the actual project license before distribution and review the licenses of all CAD, rendering, geometry, and conversion dependencies.
