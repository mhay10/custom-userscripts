import { waitForElement } from "@repo/common-utils";
import { LOGGER } from "./logger";
import { injectStyles } from "./styles";
import { addDarkModeToggle } from "./toggle";

// Flag to check if script has already been injected
const INJECTED_ATTR = "data-scryfall-dark-mode";

async function main(): Promise<void> {
    // Avoid re-injecting the dark mode styles if they already exist
    if (document.documentElement.hasAttribute(INJECTED_ATTR)) {
        return;
    }
    document.documentElement.setAttribute(INJECTED_ATTR, "");

    if (injectStyles()) {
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

main().catch(LOGGER.error);
