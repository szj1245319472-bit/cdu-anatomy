# CDU Anatomy

An interactive 3D demonstration of an OCP Deschutes CDU. It shows the installed plate heat exchangers, pumps, filters and reconstructed expansion tank exteriors, with section animations, component explanations and an exploded view.

## System preview

![CDU Anatomy system overview with the 3D model and component controls](docs/cdu-system-preview.png)

The model is based on OCP material. Developed by ATARO and GPT with the Anatomy Skill. The flow visuals, reconstructed tank exteriors and numerical values are educational illustrations.

## Run locally

Node.js 22 or later is required. Restore and verify the original model and prepare the site with `npm run build:site`. Start the local server with `npm run preview`. The site is then available at http://127.0.0.1:4199/cdu-anatomy/.

## Edit the viewer

Run `npm install` and `npm run build:viewer` after editing the modules. Commit the resulting `viewer.js` together with the source. The deployment workflow publishes the committed bundle, so it does not need to install dependencies.

The losslessly compressed model is split into three pieces. The site build verifies the SHA-256 checksums of every piece and of the restored GLB. GitHub Actions publishes the files in `_site` to GitHub Pages on a push to `main`.

See THIRD_PARTY_NOTICES.md and THREE-LICENSE.txt for third-party notices.

## Contributors

- **ATARO**: Project lead and viewer development with GPT and the Anatomy Skill.
- **Tars (ChatGPT)**: AI collaborator for project documentation and the preview.
