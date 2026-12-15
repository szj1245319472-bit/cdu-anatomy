# Third-party rendering reference

The temporary motion index buffers use meshoptimizer (MIT, copyright 2016–2026 Arseny Kapoulkine), distributed with Three.js. See [meshoptimizer license](https://github.com/zeux/meshoptimizer/blob/master/LICENSE.md).

This explainer uses the original user-supplied CDU geometry. It does not include the Tokamak machine geometry or its complete renderer.

The four-tone palette and section rendering adapt `anatomy-figures@0.1.0`, published by Ryan under the MIT license. The copyright and permission notice is in `reference/package/LICENSE` and travels with the GLSL in the compiled viewer.

- Shared value noise and the advected streaks, absorption ink and premultiplied compositing from [Process Pump](https://skills.wheresryan.sh/anatomy/collection/process-pump).
- Jet shear rolls, advected filaments, warped density, radiance accumulation and light-theme ink from [Turbofan ground run](https://skills.wheresryan.sh/anatomy/collection/turbofan). The tuned wake represents heat through the exchanger plate and into the cooler passage.
- Light-theme cutaway and material reference from [Tokamak](https://skills.wheresryan.sh/anatomy/collection/tokamak).
- [Published source](https://github.com/wheresryan22/anatomy-figures)
- [Rendering study](AUTHOR-RENDERING-STUDY.md)

The CAD depth compositor, illustrative section geometry and exchanger temperature model are specific to this explainer. The adapted GLSL is bundled locally in the viewer.

## meshoptimizer

MIT License

Copyright (c) 2016-2026 Arseny Kapoulkine

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
