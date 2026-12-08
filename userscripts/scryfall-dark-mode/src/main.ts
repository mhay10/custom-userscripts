import { waitForElement } from "@repo/common-utils";
import { LOGGER } from "./logger";
import { injectStyles, setStylesEnabled } from "./styles";
import { addDarkModeToggle, getSavedThemePreference } from "./toggle";

// Flag to check if script has already been injected
const INJECTED_ATTR = "data-scryfall-dark-mode";

async function main(): Promise<void> {
    // Avoid re-injecting the dark mode styles if they already exist
    if (document.documentElement.hasAttribute(INJECTED_ATTR)) {
        return;
    }
    document.documentElement.setAttribute(INJECTED_ATTR, "");

    // Inject the dark mode styles into the page
    if (injectStyles()) {
        LOGGER.info("Scryfall dark mode styles injected");
    } else {
        LOGGER.error("No <head> found; could not inject dark mode styles");
        return;
    }

    // Set the initial theme after header is loaded
    waitForElement<HTMLElement>("#header .header-links").then((header) => {
        // Add the toggle button to the header
        addDarkModeToggle(header);

        // Set the initial theme based on saved preference
        const savedPref = getSavedThemePreference();
        setStylesEnabled(savedPref);
    });
}

main().catch(LOGGER.error);
