# Frame Studio

## [Open Frame Studio in your browser →](https://achiee7.github.io/frame-studio/)

**No installation or account is needed.** Open the link above, draw your frame, and view the calculated forces in Results. Use the save icon to keep a named project in your browser.

An open-source, browser-based editor and calculator for 2D and 3D structural frames. Draw beams and struts, add supports and loads, dimension the sketch, and inspect reactions, member forces and deflections.

Projects, recovery drafts and named beam presets stay in your browser. There is no account, collaboration service, database, API key, analytics or backend. No project data is sent to a server. This edition is independent of the separately hosted collaborative app.

![Frame Studio reaction results](docs/screenshot.jpg)

## Verify the solvers

Open **Main menu → Settings → Solver verification** to run 22 built-in benchmarks in your browser. Expand a case to inspect its model and loads. Drag a 3D model to rotate it. Select a value in the **Reference** column to see the worked equations, or choose **Show all steps** to follow the entire case. Each numerical check includes the solver result, absolute error and tolerance.

**Run again** repeats the calculations. The **JSON** download includes the example inputs, reference equations in TeX, unrounded comparisons, the run time and, on GitHub Pages, the source revision.

The suite covers 2D and 3D elastic frames, material loading and unloading, instability and small-displacement limits. It uses separate example models and leaves your drawing and preferences untouched. A passing run verifies the listed examples only. It cannot certify a project or replace independent engineering review. See the [benchmark calculations and acceptance criteria](docs/verification.md).

## Navigate the studio

Press **Ctrl+K** to search the current workspace, the project menu and model components, even when the tree is closed. Use the arrow keys to select a result and **Enter** to run it. **Ctrl+0** fits the active drawing. Scroll the ribbon or use the arrows to reach tools on narrow screens. The pin collapses the ribbon between commands.

In **2D Model**, the first beam or strut point is a preview. **Esc** cancels it without adding or splitting geometry. The second point commits both endpoints and the new member as one undoable edit.

In **2D Results**, load labels follow the active combination. For a factored value, the tooltip includes the original input. Partial material steps use the accepted load fraction. In **3D Results**, select a support for its signed X, Y and Z force and moment components. On small screens the drawing prioritizes the selected support or the largest reaction, with magnitudes shown as |R| and |M|.

## Draw and analyse a 3D frame

Open **3D Model** and choose **Beam** or **Strut**. Pick two endpoints on the grid, or enter exact X, Y and Z coordinates in the project length unit. Keep placing points to draw a chain. Press **Enter** to finish. For a second level, select the XY workplane and set its Z offset to the level height. The XZ and YZ planes let you draw elevations.

Drag in **Orbit** to rotate, use **Pan** to move the view, and scroll to zoom. The view menu switches between isometric, top, front and right. **Fit** brings the whole frame into view.

Use **Joint** to split a member or connect members at a shared 3D intersection. When geometry overlaps in a view, the picker shows the candidate coordinates. Select a joint to edit its position, connection and support, or select a member to inspect its true length and endpoints.

**Ctrl-click** two items in either sketch (**Cmd-click** on macOS) to see constraints for that pair next to the pointer. Two joints can connect or align. A joint and a separate member offer point-on-member and midpoint. Two members offer equal length, parallel, perpendicular or collinear. In 3D, **Along X**, **Along Y** and **Along Z** align a member or point pair with the chosen global axis.

In **3D Model → Dimension**, pick a member for its true length, two joints for their true or axis distance, two members for their angle, or a member and a joint for perpendicular distance. Enter a value to drive the sketch. Click a dimension label to edit its value and drag the label to reposition it. Both the 2D and 3D drawings save in the same project.

Select a 3D joint or member to add a load. Open **3D Results** for support reactions, deflection, axial force, two shear components, biaxial bending and torsion. Check any joint for XYZ results or select a member to inspect stations along its length. See [3D element properties, supports and analysis limits](docs/spatial-analysis.md).

## Sections and easier modelling

- Open **Build → Sections** for HEA, HEB, IPE, hollow profiles and EN 39 scaffold tubes. **Use section** applies the profile to one member. **Apply to multiple** returns to the drawing so you can pick several members, then apply once. A member’s quick selector includes the profiles used in its drawing and your favourites.
- Star favourite sections, or create named custom profiles from a standard shape and edit all dimensions. Favourites, saved sections and CAD mass properties stay in your browser and travel with backups.
- Member settings put end releases and continuity first, followed by a foldable section preview.
- The 2D and 3D workspaces share a CAD ribbon. Build and Forces use labelled commands. Hover or keyboard-focus a constraint icon for its name and usage. Use the pin at the right edge to collapse the ribbon between commands.
- The model tree opens on the left. Expand Components or Forces and select an item to edit its properties. Shift-click and box selection extend the 2D selection.
- Select a member and choose Horizontal or Vertical in 2D, or Along X, Y or Z in 3D. Ctrl-click a single member for the same axis choices beside the cursor. Both drawings refine their grid as you zoom in.
- Press Enter to finish drawing; Escape cancels the preview. Member lengths appear on the canvas.
- Apply point or distributed forces normal to a beam, following its angle. Deflection diagrams show actual displacement values in the selected units. Hover the section name for read-only properties.

- Click a boxed dimension on a profile drawing to resize it live, in the section library or selected member preview. Enter applies the size. Escape restores it. Standard profiles become custom snapshots. Area and inertia recalculate; resizing a continuous beam preserves each segment’s material.
- Member stress colours vary continuously from green at zero to yellow at 50% and red at 100% of yield stress or above. Material status separately lists yielding and any modelled failure. The Stress view labels the section peak. Deflection uses an independent blue–purple magnitude scale.
- Results update during dragging. A persistent background material solver keeps the latest edit; a clearly labelled elastic preview updates immediately while it catches up. Older material results are never drawn on a newer model.
- Settings includes 0–10 decimal places and decimal/scientific notation. The sketch, result labels and report summaries use the saved display preferences; unrounded calculations and input precision are retained.

See [section data, calculation conventions and controls](docs/sections.md) for details.

## Save projects

Use the save icon next to undo/redo. Open **Menu → Projects** to reopen a project, save a copy, archive/restore projects, or import/export JSON. A recovery draft is saved automatically and survives refresh. Named sections and CAD mass inertia values are kept in the local beam library.

**Back up saved projects and beams** exports all named projects (including archived ones) and named beam presets. Save the current draft first, or export it separately. Importing a backup merges it with existing browser data; conflicting IDs are copied to new IDs instead of overwriting an existing project.

Browser storage uses `localStorage`, not cookies. It can hold full frame models without sending them with web requests. It belongs to the current browser profile and website origin; another device, private browsing, a changed domain, or clearing browser/site data does not retain the same library. Keep JSON backups of important work. The app reports storage failures rather than claiming a failed save succeeded.

If the recovery draft cannot be read, automatic saves leave it untouched until you deliberately save a named project. A visible storage warning means you should export your frame before closing the page.

Exported single-frame JSON uses the same `frame-studio-v1` format as the collaborative edition. To move a frame from there, export its JSON and import it here. Nothing is imported automatically from the shared service.

## Modelling and analysis

- The solver stores geometry in m, forces in kN and stiffness in kN/m². Settings independently select metric or imperial dimensions, forces, moments, stress/yield, deflection and distributed-load length units. Changing display units preserves the physical model. Numbers use a decimal comma and dot thousands separator (12.345,67); enter decimals with a comma.
- Rigid joints share translation and rotation. Crossing pins share translation while preserving separate rotations for different continuous member families. An internal hinge releases all attached member ends. Individual end releases override joint continuity.
- Crossings remain disconnected until joined. Geometric collinearity does not itself make two segments one physical beam. Dimension constraints affect the undeformed sketch, not the structural stiffness equations.
- Loads at member ends stay attached to the corresponding node. Interior loads can keep an explicit distance from a member end.
- Each force vector or moment can be independently marked as reversible. Impossible combined cases can be excluded before report generation. Reports use only included cases, a common bending-diagram scale, equilibrium residuals and a final complete node-results table.

**2D Results** offers both linear elastic analysis and **Material · loading & unloading**. Material mode uses small-displacement distributed-fibre Euler–Bernoulli elements with bilinear kinematic hardening, incremental loading and an unloading path to zero force. In the material status panel, green indicates elastic response, orange plastic history, and red an entered tensile/strain limit or an ideal perfectly plastic mechanism. Permanent set is available after a completed unload. Gray means unresolved, not proven failure. Material mode supports 20 members and requires a section shape; elastic analysis supports 80 members and A/I-only sections.

S235JR is the default. The material library has 20 starting presets across structural steels, stainless grades, aluminium alloys and engineering plastics. Yield/proof strength, modulus, post-yield tangent and optional tensile/strain limits are editable. Catalog hardening is an assumed 1% of E, not a certified curve. Some presets deliberately have no failure limit. Product form, thickness, environment and stress–strain data require verification; plastics use a short-term symmetric approximation without creep or temperature effects.

**Worked reports** render LaTeX equations with actual numerical substitutions. The elastic reversal report includes geometry, element stiffness, transformations, supports, a solved matrix row, end actions, reactions and equilibrium checks for every included case. Results → result options → **Download worked calculation report** exports the current material run, a single-fibre plastic correction, the converged loading/unloading path, residual deformation and limit criteria. Both reports embed unrounded audit JSON, math styles and fonts and can be printed or saved as PDF without an external CDN. Elastic reversals are independent elastic runs, not a nonlinear plastic-history envelope.

Neither mode checks buckling, second-order response, connection failure, shear failure, creep, fatigue, dynamics or design-code compliance. Material failure limits are not an all-modes safety verdict; no post-rupture deformation is predicted. Mass moments of inertia are reference data, not area inertia for static bending. Verify the model and analysis independently before engineering design use. See [material and report methodology](docs/material-analysis.md).

<details>
<summary><strong>For developers: local setup, self-hosting and tests</strong></summary>

The instructions in this section are only for people changing the source code or hosting their own copy. To use the calculator, open [the live website](https://achiee7.github.io/frame-studio/); no setup is required.

### Run locally

Install Node.js 22.18 or newer (Node 24 is used in CI), then:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To verify the production build:

```sh
npm test
npm run build
npm run preview
```

The `dist/` directory is the complete static website. Serve it over HTTP or HTTPS; opening `index.html` as a `file://` URL is not supported. The app makes no external font requests. Once loaded, calculations and storage run locally; this is not an installable offline PWA.

### Publish your own copy on GitHub Pages

1. Create your own GitHub repository and upload this folder's contents, including `.github/workflows/pages.yml` and `package-lock.json`. Do not upload `node_modules/` or `dist/`.
2. Push to the `main` branch.
3. In **Settings → Pages → Build and deployment**, choose **GitHub Actions**. Rerun the workflow if the initial run occurred before Pages was enabled.
4. The included workflow tests, builds and publishes `dist/`. Its deployment URL appears in the Actions run and repository Pages settings.

Vite uses relative asset paths (`base: './'`), so the same build works at a repository subpath such as `/frame-studio/` or at a custom-domain root. If your default branch is not `main`, update the workflow's branch filter.

Other static hosts can also serve `dist/`. `vite preview` is only a local preview server, not a production hosting service. The workflow follows the [Vite deployment guide](https://vite.dev/guide/static-deploy.html).

### Tests and source layout

`npm run verify` runs the same benchmark code as Settings and checks the reporting and failure paths. A failed benchmark exits with a nonzero status. The suite also runs under `npm test` before the Pages build.

`npm test` runs analytical beam/truss benchmarks, an independent Python-derived four-arm reference, equilibrium checks, CAD dimensions and constraints, rigid/floating sketch behaviour, load placement, reversals, reports and browser-storage failure/backup tests, analytical plastic bar/bending and unloading benchmarks, failure load factors, independent unit conversions and worked-report trace checks.

- `app/solver.ts`, `app/plastic.ts`: elastic and material finite element analysis.
- `app/model.ts`, `app/cad.ts`: model validation and sketch constraints.
- `app/studio.tsx`, `app/studio-header.tsx` and `app/project-panel.tsx` provide the editor and project controls.
- `app/planar-labels.ts` and `app/spatial-labels.ts` place annotations in screen coordinates.
- `app/local-storage.ts`: browser project, recovery and preset storage.
- `app/frame-report.ts`, `app/material-report.ts`, `app/report-calculations.ts`: printable worked reports.
- `app/units.ts`, `app/materials.ts`: display conversions and sourced material presets.
- `scripts/build-math-assets.mjs`: regenerate embedded KaTeX CSS/fonts after updating KaTeX.
- `scripts/`: tests, independent reference and source-release packager.

The UI and solver were independently implemented. No source code or private assets from the original FrameDesign website are included. Only authored application files and sanitized numerical test fixtures were retained from the collaborative edition; authentication, deployment identifiers, credentials and stored shared projects are excluded.

</details>

## License

Copyright © 2026 Frame Studio contributors. Application code is licensed under **GPL-3.0-only**; see [LICENSE](LICENSE). This program comes without warranty. Dependencies retain their respective licenses.

Every production build includes `LICENSE.txt`, dependency notices, and a matching `frame-studio-source.zip`. **Menu → About & license** exposes those files. Keep these files and the corresponding source available when redistributing the built website. The source archive is generated automatically from this checkout during `npm run build`; generated archives, dependencies and build output are excluded from the archive itself.

Diagram scales remain fixed during live editing; use **Fit diagram** in the left result options to reset them. Both solvers screen their small-displacement applicability. At a 2D range stop, the member colours switch to utilisation of the small-displacement thresholds (0.1 rad rotation/slope, 2% strain or 5% relative displacement/member length). The warning identifies the rejected trial and labels the load fraction used for the colours. A rejected linear trial can be visualised for diagnosis only. Grey indicates unavailable evidence. Out-of-range extrapolations are not valid deformation or failure predictions; see [analysis method and limits](docs/material-analysis.md). Model tree, build tools and result options open on the left.
