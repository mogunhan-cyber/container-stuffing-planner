# Shipment Decision & Container Stuffing Planner

A free, browser-based tool by **Mohan Ekanathan, CMILT** that turns a packing list into an LCL or FCL decision, then a 3D container stuffing plan with a loading card and a lashing plan to the CTU Code (sea area C).

**Open the tool:** https://mogunhan-cyber.github.io/container-stuffing-planner/

## What it does
- LCL or FCL decision from volume, weight, sizes and lane settings, with risk flags
- Ten cargo types with their own rules: orientation, stacking, layers, floor-only, fragile, DG, top-loading
- 20GP, 40GP, 40HC, open tops and flat racks, including out-of-gauge figures
- "Your call" questions before planning, only when they apply
- 3D stuffing plan, step-by-step loading card, lashing plan, PDF and PNG output

## Quality
Tested with 8,400 random cargo lists (0 rule breaks), 12 industry benchmarks, 148 browser tests and an independent review. See [qa-report.pdf](qa-report.pdf).

## Important
Planning aid only. Not a certified load plan, lashing calculation or engineering advice. Loading and securing must follow the IMO/ILO/UNECE CTU Code, carrier rules and local law, and be checked by a competent person.

## Credits
three.js (MIT), jsPDF (MIT), SheetJS (Apache 2.0), Tabler Icons (MIT), IBM Plex fonts (SIL Open Font License). Data sources: CTU Code; Hapag-Lloyd publications; ISO 1496-1.

© 2026 Mohan Ekanathan. All rights reserved. See [LICENSE](LICENSE).
