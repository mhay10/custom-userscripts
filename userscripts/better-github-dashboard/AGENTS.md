# AGENTS.md - Better GitHub Dashboard

Rules for the Better GitHub Dashboard userscript in `userscripts/better-github-dashboard`. Repo-wide rules (reply format, checks, working style) are in the root `AGENTS.md`.

## Project layout

- `src/main.ts` is the entry point. It stops when no user is logged in, then runs `injectUI` once and again on every `turbo:load` event. GitHub navigates with Turbo, so the script has to re-inject after each dashboard visit
- `src/config.ts` holds every GitHub selector (`CONFIG.selectors`), the request endpoints, the delays, the pagination limits and the search queries. Put new selectors here, not inline in a module
- `src/types.ts` holds the shared interfaces, including `Config` and its `Selectors` interface. Add a key to `Selectors` whenever you add a selector to `CONFIG.selectors`
- `src/state.ts` holds `STATE` and `setCurrentUser`, which reads the login from `meta[name="user-login"]`
- `src/logger.ts` holds `LOGGER`
- `src/modules/styling.ts` hides GitHub's own elements with an injected `<style>` tag (the Copilot widget, the sidebar "show more" button and the original repo list) and injects the two stylesheets below. Every tag uses the CSP nonce from `getCspNonce`
- `src/modules/grouped-repos.ts` fetches `/dashboard/ajax_my_repositories` page by page, parses each `li`, groups repos by owner and renders them into `#better-gh-dash-repos-list` before the original repo list. The current user's repos are grouped as "Personal"
- `src/modules/queues.ts` fetches `/search` as JSON for assigned issues, review requests and created pull requests, and renders each as a `details.better-gh-dash-queue` before the main feed. It reads `payload.blackbirdSearchRoute` from the response
- `lib/sidebarStyles.css` styles the grouped repo list. `lib/queueStyles.css` styles the queues. Both are imported with `?inline` in `styling.ts`
- `dist/` is build output. Rebuild it after every change
- Shared helpers (`delay`, `clamp`, `escapeHtml`, `formatRelativeTime`, `getCspNonce`) come from `@repo/common-utils`

## What depends on GitHub

GitHub changes its markup, endpoints and JSON often. Three kinds of dependency can break, and each one fails differently

- **Selectors in `CONFIG.selectors`.** A stale selector fails silently. Nothing is hidden, or the queues or grouped list never appear. `mainFeed` and `repoList` are the most important, because the queues and the grouped list are inserted relative to them and return early when they are missing
- **Parsing of fetched data.** `parseRepoNode` expects `a[data-hovercard-type="repository"]` and `img.avatar, img.avatar-small` inside each `li`. `injectQueues` expects the `blackbirdSearchRoute` field names (`page_count`, `results`, `repo.repository.owner_login`, `hl_title`, `author_avatar_url`, `num_comments`, `created`). The `repoPaginationNext` selector (`input[name="repos_cursor"]`) decides when pagination stops
- **Primer CSS variables used by `lib/*.css`.** The stylesheets use variables such as `--borderColor-default`, `--bgColor-default`, `--bgColor-muted`, `--fgColor-default`, `--fgColor-muted`, `--fgColor-link`, `--borderColor-muted`, `--bgColor-success-muted`, `--fgColor-success`, `--bgColor-danger-muted`, `--fgColor-danger` and `--bgColor-draft-muted`. A renamed variable makes a color fall back or vanish

## Styling rules

- Prefix every class and id the script creates with `better-gh-dash-`, so it cannot collide with GitHub's own names
- Use GitHub's Primer variables for colors so the script follows the user's light, dark and high-contrast themes. Do not hard-code colors, except in a `var()` fallback
- Add a fallback to any Primer variable that is not present on every theme or page
- The script's own markup (queues and grouped repos) is built from template strings. Pass every value that comes from GitHub through `escapeHtml`
- Only hide GitHub's elements through `hideUiElements` and the selectors in `CONFIG.selectors`. Do not hide an element with a selector that is not in `config.ts`
- Match the existing file's indent. `.prettierrc` uses 4 spaces, but `lib/queueStyles.css` ends with a few 2-space rules. Do not reformat unrelated lines

## Build and checks

- Build with `npm run build` inside this folder, or `npm run build -w @userscripts/better-github-dashboard` from the repo root. The build runs `tsc` first. Always rebuild after editing CSS or any file in `src/`, and wait for the edit to finish first so the build contains it
- From the repo root, run `npx eslint userscripts/better-github-dashboard/src` and `npx prettier --check` on the files you changed
- The built file is `dist/Better-Github-Dashboard.user.js`. The userscript `@match` entries are `https://github.com/` and `https://github.com/dashboard`

## Testing with a browser

- Test every selector or visual change on the real signed-in dashboard at `https://github.com/dashboard`, using the Playwright browser tools. The page needs a login, so ask the user to sign in themselves in the browser tab. Never enter, request or store credentials
- Browser pages close between turns, and the login may not carry over. Reopen the page and check that the URL is the dashboard and not `/login` before judging anything
- Confirm each selector in `CONFIG.selectors` against the live page with `document.querySelectorAll` and report the match count, instead of reading the selector and guessing
- Fetch the two data endpoints from the page and check their shape before changing the parsing code. `/dashboard/ajax_my_repositories?location=left&repos_cursor=1` returns HTML. `/search?q=...&type=pullrequests&p=1` with `Accept: application/json` returns JSON
- Check both computed styles (`getComputedStyle`) and a screenshot, in light and dark themes. Screenshots can be taken mid-transition, so wait about two seconds before judging a color
- Check that the queues and the grouped repo list still render after a Turbo navigation away from the dashboard and back, with no duplicates
- Check the console for errors, including Content Security Policy errors, when the script is loaded
- Inject the built `dist/Better-Github-Dashboard.user.js` into the live page
    - GitHub's CSP only allows scripts from `github.githubassets.com`. A route on a `github.com` URL is blocked. Serve the file with `page.route` on `https://github.githubassets.com/__bgd.js**`, using `route.fulfill` with the `path` option, then load it with `addScriptTag` and that URL. Use a new `?v=` value on each injection
    - The Playwright code runs without Node file access, so `require("fs")` is not available. The `path` option of `fulfill` is the way to read the file
    - Reload the page before each injection. The script's re-injection guard is the style tag ids, so a second injection into the same page does not give a clean result
    - Remove the route with `page.unroute` when finished
- GitHub's own `dashboard-*.js` closes every `details` under `.js-left-column-scroll-container` through an IntersectionObserver shortly after load. That is why `keepPersonalCategoryOpen` re-opens the Personal group, and why `CONFIG.delays.personalOpenSettle` is 3000. Check that the group stays open over several fresh reloads, and that a manual close stays closed

## Selectors and names

- Use the user's wording for selectors and names. Confirm the actual selector on the live page before writing it into `config.ts`
- If the user's note contains an apparent typo, use the correct existing name and say so in the summary
- When a selector stops matching, prefer a stable attribute (`data-*`, `aria-*`, `name`, `partial-name`) over a generated class name, and say which attribute was chosen and why
