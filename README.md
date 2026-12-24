# CDU Anatomy

An interactive 3D demonstration of an OCP Deschutes CDU. It shows the installed plate heat exchangers, pumps, filters and reconstructed expansion tank exteriors, with section animations, component explanations and an exploded view.

## System preview

![CDU Anatomy system overview with the 3D model and component controls](docs/cdu-system-preview.png)

The model is based on OCP material. Developed by ATARO and GPT with the Anatomy Skill. The flow visuals, reconstructed tank exteriors and numerical values are educational illustrations.

## Using the viewer

[Open the live CDU Anatomy viewer](https://szj1245319472-bit.github.io/cdu-anatomy/). The system overview draws a lightweight, rotatable assembly first. Only the plate heat exchanger plays by default; pumps, filters, pipe flow, tank labels and the 15-group exploded view are opt-in. Systems that request reduced motion start paused.

A fresh browser opens in **English**. Choose **中文** beside the heading for Simplified Chinese or **English** to switch back. The choice is stored only in the current browser; switching preserves selections, playback and the camera. Engineering values and units do not change.

## Run locally

With Node.js 22.13 or later, run `npm run build:site` to assemble the checked-in assets, then `npm run preview`. Open http://127.0.0.1:4199/cdu-anatomy/. GitHub Pages serves the same project subpath.

## Edit and rebuild

Run `npm ci` and `npm run build:viewer` after changing the editable sources in `viewer/`. Commit the updated entry, split chunks, and `web-assets.json` with the source. The Pages workflow verifies every browser asset and the lightweight model before publishing; deployment requires no dependency installation.

The 5,787,856-byte Meshopt-compressed overview is the only model served. The previously published full-resolution archive remains in the repository for provenance; it is not part of the Pages build or downloaded by the viewer. The illustrations and operating values are educational, not a substitute for engineering or maintenance instructions.

See [third-party notices](THIRD_PARTY_NOTICES.md) and [the Three.js license](THREE-LICENSE.txt).

## Contributors

- **ATARO**: Project lead and viewer development with GPT and the Anatomy Skill.
- **GPT (Tars)**: AI collaborator for development, model-loading optimization, interaction, bilingual UI, testing, and documentation ([OpenAI Codex](https://github.com/codex)).
