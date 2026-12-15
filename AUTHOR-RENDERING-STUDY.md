# Rendering study: Anatomy Tokamak

Reference inspected on 9 December 2026: the live Tokamak page, the author's rendering notes, and the published MIT-licensed `anatomy-figures@0.1.0` package. The package was downloaded for source inspection without installing it or executing its package scripts. Its license is retained under `reference/package/LICENSE`.

## What actually creates the look

- The mechanical drawing is SVG, with four controlled side tones and a separate white top. It is not a uniformly bright PBR render. The live figure's tokens are top `#ffffff`, then `#dcdcd9`, `#e5e5e2`, `#ededea`, `#f4f4f1`.
- Light is locked to the camera's left. Part shading stays coherent as the view changes.
- Different line strengths distinguish outer structure from fine details. Lines are not blended repeatedly into dark seams.
- A deliberately darker cavity gives the coloured subject local contrast. The cavity also receives a limited colour tint from the active field.
- The effect is ray marched in world space with the same orthographic projection as the solids. The published Tokamak shader uses up to 160 samples and tests solid occlusion.
- Body emission, contact light, haze and reflected tint have separate accumulators. The light-theme `glowInk` builds a saturated body, a pale core and controlled coverage. It uses premultiplied compositing, not a translucent pastel slab over white.
- The finished ink is faded once. Inputs share the physical model and the animation clock.

## Faults in the previous CDU version

The compressed PBR shading washed away changes in surface orientation. Repeated translucent CAD edges built up in dense regions. The twelve water films read as floating coloured sheets, and the effect had no confined interior or convincing occlusion.

## Adaptation to the supplied CAD

The 470-instance exterior uses the four side tones and white tops as direct fills, with lighting fixed to the camera's left. Every source mesh keeps its original geometry and transform. CAD fragment clipping opens a local, rounded section in each installed exchanger. The remaining source surfaces give the section a shaded interior.

The author's SVG uses separate paths for solid outlines and creases with a fixed screen-space stroke. The 3D viewer writes a source-solid key, the projected normal and depth for each visible surface. These identify boundaries where two pale parts overlap as the camera turns. A depth change beyond the slope of the local surface also catches self-occlusion. The drawing uses the author's medium grey for silhouettes, light grey for joints, and faint grey along source mesh creases. The CAD drawing is sampled at twice the display's CSS resolution to keep the fine strokes even.

The orthogonal longitudinal section is inset from the outside wall of an installed exchanger. The CAD depth texture keeps the surrounding pipework in front of the effect. The Process Pump's two-octave streaks and absorption ink vary the liquid's tint as it flows. The optical path ends at a plate wall or the section boundary. From Turbofan ground run, rolled and warped wake layers, filaments and front-to-back radiance accumulation make the heat visible as it crosses the steel and dissipates in the cooler passage. The fluid, heat and light dither share the same pausable clock.

The CAD colour, depth and line drawing are cached while the assembly is still. Only the volume compositor animates. Orbit, resize, the section transition and operating-point changes invalidate the base drawing.

Sources: [Tokamak figure](https://skills.wheresryan.sh/anatomy/collection/tokamak), [author's rendering explanation](https://skills.wheresryan.sh/anatomy/how-i-built-it), [published source](https://github.com/wheresryan22/anatomy-figures).
