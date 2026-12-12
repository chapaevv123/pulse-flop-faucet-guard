# GitHub Pages deployment record

Status: owner-approved public deployment completed on 12 December 2026. The community post has not been sent.

1. The owner authorized commit, push, free GitHub Pages, deployment, tag, and release while reserving community posting for separate approval. The published `v0.1.0` tag remained unchanged.
2. The v0.2.0 source was pushed to `main`. [Windows and Ubuntu CI](https://github.com/chapaevv123/pulse-flop-faucet-guard/actions/runs/49013184549) passed `npm ci`, `npm run check`, `npm run web:build`, and `npm pack --dry-run` for the corrected public build.
3. GitHub Pages was configured with `build_type=workflow` on the free public repository. The deployment job is enabled only for `main`, with `contents: read`, `pages: write`, and `id-token: write` plus the `github-pages` environment.
4. [Pages build and deploy](https://github.com/chapaevv123/pulse-flop-faucet-guard/actions/runs/49013291764) both passed. The public URL is **https://chapaevv123.github.io/pulse-flop-faucet-guard/**.
5. Fresh Edge desktop/mobile smoke testing on the public HTTPS URL passed eight synthetic examples, HTTP 503/429/202, Retry-After, malformed JSON, import/edit, sanitized export, no console errors, no horizontal mobile overflow, and zero requests after static resource loading. HTML, JS, and CSS returned HTTP 200.
6. Future deployments should run the same CI and public smoke gates. Do not post to third-party communities without separate owner approval. No npm publication is planned.

The Vite config uses `base: '/pulse-flop-faucet-guard/'` and builds to `web-dist`. The Pages artifact action is `actions/upload-pages-artifact@v5`; deployment uses `actions/deploy-pages@v5`. The repository base path follows [Vite](https://vite.dev/guide/static-deploy) and [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) guidance.
