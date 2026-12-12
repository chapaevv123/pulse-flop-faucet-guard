# GitHub Pages deployment plan — approval required

Status: prepared locally; no push, Pages setting change, workflow dispatch, deployment, release, or community post has been performed for v0.2.0.

1. Owner reviews the final source diff, local test logs, release notes, and independent audit result. Keep the published `v0.1.0` tag unchanged.
2. After separate owner authorization, commit and push the reviewed v0.2.0 source to `main`. The existing Windows/Ubuntu CI workflow should run `npm ci`, `npm run check`, `npm run web:build`, and `npm pack --dry-run`; confirm both OS jobs pass.
3. In repository Settings → Pages, set **Build and deployment → Source → GitHub Actions**. This is a remote setting and is not changed in this preflight.
4. After explicit deployment authorization, enable the `deploy` job in `.github/workflows/pages.yml` by replacing its `if: ${{ false }}` gate with an approved condition. The workflow currently starts only via `workflow_dispatch`; its build job uploads `web-dist` and the gated deploy job has `contents: read`, `pages: write`, and `id-token: write`, plus a `github-pages` environment.
5. Dispatch the Pages workflow and verify the successful job, artifact, and deployment URL. Check `https://chapaevv123.github.io/pulse-flop-faucet-guard/` in a fresh browser session: HTML, JS, CSS, CSP, desktop/mobile layout, one synthetic analysis, sanitized export, and no application network request after static resources load. Do not paste real secrets into the public smoke test.
6. Only after owner approval and a successful public smoke test, prepare the v0.2.0 GitHub Release and community post. No npm publication is planned.

The Vite config uses `base: '/pulse-flop-faucet-guard/'` and builds to `web-dist`. The Pages artifact action is `actions/upload-pages-artifact@v5`; the disabled deploy job uses `actions/deploy-pages@v5`. These versions and the repository base path follow current [Vite](https://vite.dev/guide/static-deploy) and [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) guidance. Remote workflow execution and the public URL remain unverified until authorization.
