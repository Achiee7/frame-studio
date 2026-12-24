# Solver verification

**Main menu → Settings → Solver verification** runs 22 benchmarks with 120 checks in a dedicated browser worker. **Run again** starts a fresh worker. No open project data enters the suite.

1. Open a benchmark to see its input geometry, supports and loads. The diagrams use snapshots taken before solving. Arrow lengths are schematic. Drag a 3D model or use the rotation and reset buttons. The single-fibre example plots the reference stress–strain path.
2. In a threshold case, choose **Below limit** or **Above limit** to inspect each input. Both trials are always checked.
3. Read the common inputs under **Reference method**. Select any **Reference** value to see its equation, substitutions and units, or the reason for an expected status. **Show all steps** opens every calculation for that case. Equations use decimal commas and thin spaces between groups of digits. Intermediate values are rounded for display.
4. Download **JSON** for the captured example inputs (`models`), shared TeX equations (`given`), individual derivations (`checks[].steps`), unrounded comparisons, UTC completion time and the commit ID when built by GitHub Pages.

For a local checkout, run `npm ci` and `npm run verify`. The latter runs [the same suite](../app/verification/suite.ts) as the browser. The [test driver](../scripts/test-verification.mjs) also checks the diagrams, renders every equation with strict KaTeX, verifies repeatability and report serialization, and exercises deliberately incorrect inputs. The regular `npm test` command discovers this driver automatically. A failure stops the Pages build.

## Reading a pass

The suite calls the production solvers on small examples with independent mathematical answers. A pass establishes agreement for the listed outputs within their tolerances. It does not validate field behaviour, certify a project, verify code compliance or establish that a real structure is safe. See the [material](material-analysis.md) and [3D](spatial-analysis.md) analysis limits.

For numerical checks the rule is `abs(actual − reference) ≤ floor + 1e-8 × abs(reference)`. The floor is measured in the displayed unit and keeps the comparison well defined at zero.

| Quantity | Absolute floor |
| --- | ---: |
| Force, moment, stress | 1e-8 kN, 1e-8 kN·m, 1e-8 MPa |
| Displacement | 1e-9 mm |
| Rotation or dimensionless value | 1e-12 rad or 1e-12 |

These are numerical regression tolerances for the specified small models. The tensile stop uses its own tolerance because the solver locates a crossing by subdividing a load step. Comparisons precede display rounding. Status checks require exact matches. Expected errors must identify the intended problem. Unexpected exceptions, empty cases and non-finite comparisons fail. Other cases still run.

## 2D elastic cases

[Planar inputs and checks](../app/verification/planar.ts) use kN, m and radians internally. Translations are compared in mm. Positive Y is up, positive moments are counterclockwise, and positive axial force denotes tension. The first five cases use E = 200 GPa, A = 0.006 m² and I = 0.000030 m⁴. The beam formulas follow the [Purdue beam tables](https://www.purdue.edu/freeform/me323/wp-content/uploads/sites/2/2023/10/ME-323-Craig-Superposition-Tables33.pdf) and superposition.

| Case | Independent calculation |
| --- | --- |
| Cantilever | For L = 4 m and P = 6 kN downward, uᵧ = −PL³/(3EI) = −21.333… mm. The reaction couple is +24 kN·m and the root bending moment is −24 kN·m. |
| Offset point load | With a = 1.2 m and b = 2.8 m, shear changes from Pb/L to −Pa/L. Moment Pab/L and displacement −Pa²b²/(3EIL) are continuous at the load. |
| Propped cantilever | A released end at B has zero moment. Cancelling the free-end displacement from a uniform load with an upward prop force gives Rᵦ = 3qL/8. Superposition at midspan gives −qL⁴/(192EI). |
| Rigid corner | The horizontal leg extends PL/EA and rotates −PHL/EI. The vertical leg adds its own bending displacement PH³/(3EI) to the joint translation and the displacement PH²L/EI from joint rotation. |
| Two-bar truss | Resolve −P/(2 sin α) in each bar. Projecting axial stiffness along the load twice gives a total of 2EA sin²α/L, with sin α = 4/5. |
| Four-arm frame | The [Python reference](../scripts/reference-frame.py) reduces each arm to axial and transverse stiffness at the rigid centre. Its independent three-equation solve gives centre motion, support reactions and member actions. |

The four-arm case uses [fixed model data](../scripts/fixtures/audit-original-frame.json) with a centre load of (3 kN, −12 kN, 1 kN·m). To reproduce the [reference values](../scripts/fixtures/audit-reference.json), run `python scripts/reference-frame.py` from the repository root in a clean checkout and inspect the resulting fixture diff. This script rewrites the fixture and imports no application code. The browser only reads the stored reference. The broader audit in `npm test` also covers all eight load-sign combinations.

## 3D elastic cases

[Spatial inputs and checks](../app/verification/spatial.ts) use global right-hand rotations. The beam cases use E = 200 GPa, G = 80 GPa, Iy = 4 × 10⁻⁵ m⁴, Iz = 1.6 × 10⁻⁵ m⁴ and J = 2 × 10⁻⁵ m⁴. The bending and torsion terms can be checked independently using [Castigliano’s method](https://www.egr.msu.edu/classes/me471/thompson/handout/class09_2005S_Castigliano.pdf). See also the [Duke frame element notes](https://people.duke.edu/~hpgavin/cee421/frame-finite-def.pdf) for local axes and frame stiffness.

| Case | Independent calculation |
| --- | --- |
| Rolled section | Resolve the downward force into local components −P/2 and −√3 P/2. Apply the corresponding bending stiffnesses EIz and EIy, then rotate back. For 4 kN on a 3 m cantilever the tip moves −2.923 mm in Y and −6.188 mm in Z, rounded. |
| Corner in torsion | A perpendicular arm of length H applies torque −PH to the first arm. The downward deflection magnitude is P[(L³ + H³)/(3EIy) + H²L/(GJ)]. For L = 3 m and H = 2 m, torsion contributes 30 mm of 35.833… mm. |
| Fixed ends | For a uniform load the internal deflection is −qx²(L − x)²/(24EIy), even though all nodal movements are zero. The end reaction couples have opposite signs. |
| Three struts | Symmetry gives vertical stiffness 3EA/(2√2 m) and axial force −P√2/3 in each inclined strut. |

## Material response

[Material inputs and checks](../app/verification/material.ts) use an idealized test material with E = 200 GPa and fy = 240 MPa. The bilinear tests use Et/E = 0.02 and kinematic hardening, as defined in the [OpenSees Steel01 description](https://opensees.berkeley.edu/OpenSees/manuals/usermanual/180.htm). The reference calculations are analytical.

- **Bar unloading.** At 264 MPa, the strain is fy/E + (264 MPa − fy)/Et. Unloading to zero force recovers 264 MPa/E. A 1 m bar extends 7.2 mm and retains 5.88 mm.
- **Reverse yielding.** A fibre loaded to 0.004 strain reaches 251.2 MPa. Returning to zero strain passes reverse yield after a strain drop of 2fy/E. The final stress is −(1 − Et/E)fy = −235.2 MPa.
- **Rectangular bending.** For zero hardening, integrating the stress across the section gives M = fy·b(h²/4 − c²/3), with elastic half-depth c. At 27.5 kN·m, c = 25 mm and κ = fy/(Ec) = 0.048 m⁻¹. Unloading removes M/(EI) = 0.033 m⁻¹. The residual tip movement is 7.5 mm. A single element captures constant curvature. At peak load both yield fronts align with the 48-layer boundaries, so two Gauss points per layer integrate the piecewise quadratic moment integrand exactly. This tolerance is specific to this geometry and load.
- **Tensile stop.** A limit of 264 MPa on 0.005 m² gives 1,320 kN. For a 1,500 kN target, the crossing is at 0.88. The check allows one minimum step (1/16,384) plus 1e-12 for roundoff, verifies the stress reached the limit and requires the solver to withhold unloading.

## Model limits

A free 2D beam must be diagnosed as unstable. A torque about the free axis of a pin-ended 3D beam must produce a rotational instability. Six further cases check one criterion at a time, accepting the lower load and identifying the expected reason for rejecting the higher load.

| Screen | 2D load pair | 3D load pair |
| --- | --- | --- |
| 2% axial strain | 23,880 and 24,120 kN | 31,840 and 32,160 kN |
| 0.1 rad rotation | 449 and 451 kN·m end moment | 53 and 54 kN·m torque |
| 5% relative displacement | 56 and 56.5 kN tip force | 132 and 134 kN tip force |

These deliberately large loads test the software’s small-displacement screens. They have no design or material-capacity interpretation.
