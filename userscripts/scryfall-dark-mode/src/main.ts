import { waitForElement } from "@repo/common-utils";
import { LOGGER } from "./logger";
import variablesStyles from "../lib/styles/variables.css?inline";
import globalStyles from "../lib/styles/global.css?inline";
import advancedStyles from "../lib/styles/advanced.css?inline";
import docsStyles from "../lib/styles/docs.css?inline";
import docsSyntaxStyles from "../lib/styles/docs-syntax.css?inline";
import searchStyles from "../lib/styles/search.css?inline";
import setsStyles from "../lib/styles/sets.css?inline";
import cardStyles from "../lib/styles/card.css?inline";
import teamStyles from "../lib/styles/team.css?inline";
import donateStyles from "../lib/styles/donate.css?inline";
import contactStyles from "../lib/styles/contact.css?inline";
import botsStyles from "../lib/styles/bots.css?inline";
import blogStyles from "../lib/styles/blog.css?inline";
import toggleLightSvg from "../lib/toggle-light.svg?raw";
import toggleDarkSvg from "../lib/toggle-dark.svg?raw";

// Concatenate all stylesheets together
const darkModeStyles = [
    variablesStyles,
    globalStyles,
    advancedStyles,
    docsStyles,
    docsSyntaxStyles,
    searchStyles,
    setsStyles,
    cardStyles,
    teamStyles,
    donateStyles,
    contactStyles,
    botsStyles,
    blogStyles,
].join("\n");

function main(): void {
    // Avoid re-injecting if the dark mode styles if they already exists
    if (document.getElementById("scryfall-dark-mode-styles")) {
        return;
    }

    // Create style tag and add to header
    const style = document.createElement("style");
    style.id = "scryfall-dark-mode-styles";
    style.textContent = darkModeStyles;

    const head = document.head || document.documentElement;
    if (head) {
        head.prepend(style);
        LOGGER.info("Scryfall dark mode styles injected");
    } else {
        LOGGER.error("No <head> found; could not inject dark mode styles");
        return;
    }

    // Add light/dark mode toggle button to header (wait for it to exist)
    waitForElement<HTMLElement>("#header .header-links").then((header) => {
        addDarkModeToggle(header);
    });
}

/** Swaps the toggle icon and keeps it outlined even when Scryfall's own `.header-link path` fill applies. */
function setToggleIcon(toggle: HTMLElement, svg: string): void {
    toggle.innerHTML = svg;
    // Set through CSSOM because the page CSP blocks inline style attributes
    toggle.querySelectorAll<SVGElement>("path, circle").forEach((el) => {
        el.style.fill = "none";
    });
}

/** Injects a toggle link into #header that enables/disables the dark mode style sheet. */
function addDarkModeToggle(header: HTMLElement): void {
    // Create toggle button and add to header
    const toggle = document.createElement("button");
    toggle.id = "scryfall-dark-mode-toggle";
    toggle.className = "header-link icon-only";
    toggle.type = "button";
    toggle.setAttribute("aria-label", "Toggle Scryfall Dark Mode");
    toggle.title = "Toggle Scryfall Dark Mode";
    setToggleIcon(toggle, toggleLightSvg);

    header.appendChild(toggle);
    LOGGER.info("Scryfall dark mode toggle added to header");

    let enabled = true;

    // Add event listener to switch themes when clicked
    // Using document-level delegation because element-level listeners don't fire
    document.addEventListener("click", (event) => {
        const target = event.target as HTMLElement;
        // Use the live button; the original reference can go stale if the page re-renders the header
        const button = target.closest<HTMLElement>("#scryfall-dark-mode-toggle");
        if (button) {
            enabled = !enabled;
            const style = document.getElementById("scryfall-dark-mode-styles");
            if (style) {
                // @ts-expect-error — HTMLStyleElement.disabled is supported in all modern browsers
                style.disabled = !enabled;
            }

            setToggleIcon(button, enabled ? toggleLightSvg : toggleDarkSvg);

            // A mouse click leaves the button focused, which keeps the site's :focus color after the pointer leaves. Keyboard activations (detail 0) keep focus.
            if (event.detail > 0) {
                button.blur();
            }

            LOGGER.info(`Scryfall dark mode ${enabled ? "enabled" : "disabled"}`);
        }
    });
}

main();
