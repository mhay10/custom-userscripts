import { CONFIG } from "../../config";
import { LOGGER } from "../../logger";
import { fetchQueueData } from "./api";
import { buildQueueHtml, clearQueues, insertPlaceholders } from "./render";
import { QueueConfig } from "./types";

/** Queues shown above the main feed, in display order */
const QUEUES: QueueConfig[] = [
    {
        title: "Assigned Issues",
        query: CONFIG.queries.assignedIssues,
    },
    {
        title: "Review Requests",
        query: CONFIG.queries.reviewRequestedPRs,
    },
    {
        title: "Created Pull Requests",
        query: CONFIG.queries.authoredPRs,
    },
];

/** Fetches one queue and replaces its placeholder with the result, or removes it on failure */
async function loadQueue({ title, query }: QueueConfig, placeholder: HTMLElement): Promise<void> {
    try {
        const items = await fetchQueueData(query);
        placeholder.replaceWith(buildQueueHtml(title, items));
    } catch (error) {
        placeholder.remove();
        LOGGER.error(`Failed to load queue items [${title}]`, error);
    }
}

export async function injectQueues(): Promise<void> {
    clearQueues();

    // Get element to inject queues before
    const mainFeedElem = document.querySelector(CONFIG.selectors.mainFeed);
    if (!mainFeedElem) return;

    const placeholders = insertPlaceholders(QUEUES, mainFeedElem);

    // Fetch queues concurrently and stream data into UI as it's received
    await Promise.all(QUEUES.map((queue, index) => loadQueue(queue, placeholders[index])));
}
