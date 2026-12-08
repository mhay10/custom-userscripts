// import { waitForElement } from "@repo/common-utils";
import { LOGGER } from "./logger";

const CHAT_WIDTH = "85%";

function applyStyles(): void {
    // Find each chat item and override it's CSS width variable
    const chatItems = document.querySelectorAll<HTMLElement>(".lumo-chat-item.max-w-custom");
    chatItems.forEach((item) => {
        item.style.setProperty("--max-w-custom", CHAT_WIDTH);
    });

    LOGGER.info(`Styles applied to ${chatItems.length} chat items successfully`);
}

function stylesProperlyApplied(): boolean {
    // Check that all chat item styles have the correct width variable value
    const chatItems = [...document.querySelectorAll<HTMLElement>(".lumo-chat-item.max-w-custom")];
    return chatItems.every((item) => item.style.getPropertyValue("--max-w-custom") === CHAT_WIDTH);
}

async function main(): Promise<void> {
    // Watch for DOM changes and reapply styles if needed
    // This also triggers on first load, so an extra call isn't needed
    const observer = new MutationObserver(() => {
        // Only reapply styles if not propetly applied
        const haveProperStyles = stylesProperlyApplied();
        if (!haveProperStyles) {
            LOGGER.info("DOM changes messed up styling, reapplying...");
            applyStyles();
        }
    });

    // Start watching document body for changes to child elements and subtree
    observer.observe(document.body, { childList: true, subtree: true });
}

main().catch(LOGGER.error);
