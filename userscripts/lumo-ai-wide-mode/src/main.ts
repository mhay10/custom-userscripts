import { waitForElement } from "@repo/common-utils";
import { LOGGER } from "./logger";

main().catch(LOGGER.error);

function applyStyles(width: string = "90%"): void {
    // Find each chat item and override it's CSS width variable
    const chatItems = document.querySelectorAll(".lumo-chat-item.max-w-custom");
    chatItems.forEach((el) => {
        const chatItem = el as HTMLElement;
        chatItem.style.setProperty("--max-w-custom", width);
    });

    LOGGER.info(`Styles applied to ${chatItems.length} chat items successfully`);
}

async function main(): Promise<void> {
    // Wait for chat container to load before applying style changes
    waitForElement(".lumo-chat-container")
        .then(() => {
            applyStyles();
        })
        .catch(LOGGER.error);

    // @ts-expect-error: window.navigation is not recognized when building with Vite, but it is available in the browser
    window.navigation.addEventListener("navigate", () => {
        LOGGER.info("Page change detected, reapplying styles...");
        applyStyles();
    });
}
