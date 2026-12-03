import { getCspNonce } from "@repo/common-utils";
import { CONFIG } from "../config";
import { STATE } from "../state";
import sidebarCss from "../../lib/sidebarStyles.css?inline";
import queueCss from "../../lib/queueStyles.css?inline";

/** Builds the CSS that hides GitHub's Copilot widget, "show more" button, and original repo list */
function buildHideRules(): string {
    const { copilotElems, sideShowMoreButton, repoList } = CONFIG.selectors;
    return `
        ${copilotElems}, ${copilotElems} *,
        ${sideShowMoreButton}, ${sideShowMoreButton} *,
        ${repoList}, ${repoList} * {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
        }
    `;
}

/** Appends a nonce'd style tag with the given CSS, skipping it when a tag with the same id exists */
function injectStyleTag(css: string, id?: string): void {
    // Skip if styles have already been injected
    if (id && document.getElementById(id)) return;

    // Get Content Security Policy nonce and apply to a style tag
    const style = document.createElement("style");
    const nonce = getCspNonce();
    if (nonce) style.nonce = nonce;
    if (id) style.id = id;
    style.textContent = css;

    // Add the style tag to the DOM
    (document.head || document.documentElement).appendChild(style);
}

/** Injects a stylesheet that hides GitHub's Copilot widget, "show more" button, and original repo list */
export function hideUiElements(): void {
    // Don't re-hide if already hidden
    if (STATE.copilotHidden) return;

    injectStyleTag(buildHideRules());
    STATE.copilotHidden = true;
}

/** Injects the custom sidebar stylesheet */
export function injectSidebarStyles(): void {
    injectStyleTag(sidebarCss, "better-gh-dash-sidebar-styles");
}

/** Injects the custom queues stylesheet */
export function injectQueueStyles(): void {
    injectStyleTag(queueCss, "better-gh-dash-queue-styles");
}
