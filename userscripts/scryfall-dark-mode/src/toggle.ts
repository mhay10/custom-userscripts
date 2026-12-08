import { LOGGER } from "./logger";
import { setStylesEnabled } from "./styles";
import toggleLightSvg from "../lib/toggle-light.svg?raw";
import toggleDarkSvg from "../lib/toggle-dark.svg?raw";

/** Swaps the toggle icon and keeps it outlined even when Scryfall's own `.header-link path` fill applies. */
function setToggleIcon(toggle: HTMLElement, svg: string): void {
    toggle.innerHTML = svg;
    // Set through CSSOM because the page CSP blocks inline style attributes
    toggle.querySelectorAll<SVGElement>("path, circle").forEach((el) => {
        el.style.fill = "none";
    });
}

/** Gets the saved dark mode preference from localStorage, defaulting to dark mode. */
export function getSavedThemePreference(): boolean {
    // Default to dark mode if no preference is saved
    const preference = localStorage.getItem("scryfall-dark-mode-theme");
    if (preference === null) {
        return true;
    }
    return preference === "dark";
}

/** Injects a toggle link into #header that enables/disables the dark mode style sheet. */
export function addDarkModeToggle(header: HTMLElement): void {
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

    // Get saved preference, defaulting to dark mode
    let enabled = getSavedThemePreference();

    // Add event listener to switch themes when clicked
    // Using document-level delegation because element-level listeners don't fire
    document.addEventListener("click", (event) => {
        const target = event.target as HTMLElement;
        // Use the live button; the original reference can go stale if the page re-renders the header
        const button = target.closest<HTMLElement>("#scryfall-dark-mode-toggle");
        if (button) {
            enabled = !enabled;

            // Save preference to localStorage
            localStorage.setItem("scryfall-dark-mode-theme", enabled ? "dark" : "light");
            setStylesEnabled(enabled);

            setToggleIcon(button, enabled ? toggleLightSvg : toggleDarkSvg);

            // A mouse click leaves the button focused, which keeps the site's :focus color after the pointer leaves. Keyboard activations (detail 0) keep focus.
            if (event.detail > 0) {
                button.blur();
            }

            LOGGER.info(`Scryfall dark mode ${enabled ? "enabled" : "disabled"}`);
        }
    });
}
