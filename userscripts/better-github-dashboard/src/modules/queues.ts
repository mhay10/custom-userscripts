import { clamp, delay, escapeHtml, formatRelativeTime } from "@repo/common-utils";
import { CONFIG } from "../config";
import { LOGGER } from "../logger";
import { Query, QueueItem } from "../types";

interface QueueConfig {
    title: string;
    query: Query;
}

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

/** Removes any existing queues from previous page loads */
function clearQueues(): void {
    document.querySelectorAll(".better-gh-dash-queue").forEach((elem) => elem.remove());
}

/** Inserts an empty queue before the anchor for each config, for progressive item adding */
function insertPlaceholders(configs: QueueConfig[], anchor: Element): HTMLElement[] {
    return configs.map(({ title }) => {
        const emptyQueue = buildQueueHtml(title, []);
        anchor.insertAdjacentElement("beforebegin", emptyQueue);
        return emptyQueue;
    });
}

/** Fetches one queue and replaces its placeholder with the result, or removes it on failure */
async function loadQueue({ title, query }: QueueConfig, placeholder: HTMLElement): Promise<void> {
    const items = await fetchQueueData(query);

    if (items) {
        placeholder.replaceWith(buildQueueHtml(title, items));
        LOGGER.debug(`Loaded queue [${title}]: ${items.length}`);
    } else {
        placeholder.remove();
        LOGGER.error(`Failed to load queue items [${title}]`);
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

function buildQueueHeader(title: string, count: number): string {
    return `
        <summary class="better-gh-dash-queue-header">
            <div class="better-gh-dash-queue-header-title">${title}</div>
            <div class="better-gh-dash-queue-header-info">
                <span>${count} item${count !== 1 ? "s" : ""}</span>
            </div>
        </summary>
    `;
}

function buildQueueList(items: QueueItem[]): string {
    return `
        <ul class="better-gh-dash-queue-list">
            ${
                items.length === 0
                    ? '<div class="better-gh-dash-queue-empty">No items</div>'
                    : items.map((item) => buildQueueItemHtml(item).outerHTML).join("")
            }
        </ul>
    `;
}

function buildQueueHtml(title: string, items: QueueItem[]): HTMLElement {
    const details = document.createElement("details");
    details.className = "better-gh-dash-queue";
    details.open = true;

    details.innerHTML = buildQueueHeader(title, items.length) + buildQueueList(items);
    return details;
}

/**
 * Builds a single queue item as a clickable link.
 * Left side: avatar, title, repo, state badge.
 * Right side (aligned right): author, timestamp, comment count.
 */
function buildQueueItemHtml(item: QueueItem): HTMLElement {
    const link = document.createElement("a");
    link.className = "better-gh-dash-queue-item";
    link.href = item.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.innerHTML = `
        <img class="better-gh-dash-queue-item-avatar" src="${escapeHtml(item.authorAvatarUrl)}" alt="${escapeHtml(item.authorName)}">
        <div class="better-gh-dash-queue-item-left">
            <div class="better-gh-dash-queue-item-title">#${item.number} ${escapeHtml(item.title)}</div>
            <div class="better-gh-dash-queue-item-meta-left">
                <span class="better-gh-dash-queue-item-repo">${escapeHtml(item.repo)}</span>
                <span class="better-gh-dash-queue-item-state ${item.state.toLowerCase()}">${escapeHtml(item.state)}</span>
            </div>
        </div>
        <div class="better-gh-dash-queue-item-right">
            <span>${escapeHtml(item.authorName)}</span>
            <span>${formatRelativeTime(item.createdAt)}</span>
            ${item.numComments > 0 ? `<span class="better-gh-dash-queue-item-comments">${getCommentIconSvg()} ${item.numComments}</span>` : ""}
        </div>
    `;
    return link;
}

/** The fields of GitHub's `blackbirdSearchRoute` search JSON that the queues read */
interface SearchResult {
    number: number;
    hl_title: string;
    state: string;
    author_name: string;
    author_avatar_url: string;
    num_comments: number;
    created: string;
    repo: { repository: { owner_login: string; name: string } };
}

interface SearchRoute {
    page_count?: number;
    results?: SearchResult[];
}

/** Requests one page of search results; returns `null` when the response is an error */
async function fetchSearchPage(query: Query, page: number): Promise<SearchRoute | null> {
    const params = new URLSearchParams({
        q: query.query,
        type: query.type,
        p: "" + page,
    });
    const response = await fetch(`${CONFIG.search.endpoint}?${params}`, {
        headers: {
            Accept: "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
    });
    if (!response.ok) return null;

    const json = await response.json();
    return json?.payload?.blackbirdSearchRoute ?? {};
}

/** Converts a raw search result into a normalized queue item */
function toQueueItem(result: SearchResult, type: Query["type"]): QueueItem {
    const owner = result.repo.repository.owner_login;
    const name = result.repo.repository.name;
    const kind = type === "pullrequests" ? "pull" : "issues";

    return {
        number: result.number,
        title: result.hl_title,
        href: `/${owner}/${name}/${kind}/${result.number}`,
        state: result.state,
        repo: `${owner}/${name}`,
        authorName: result.author_name,
        authorAvatarUrl: result.author_avatar_url,
        numComments: result.num_comments,
        createdAt: result.created,
    };
}

async function fetchQueueData(query: Query): Promise<QueueItem[] | null> {
    LOGGER.debug(`Fetching data for query: ${query.query}`);

    // Initialize return list and page count
    const items: QueueItem[] = [];
    let pageCount = CONFIG.search.maxPages;

    // Loop through each page of results
    for (let page = 1; page <= pageCount && page <= CONFIG.search.maxPages; page++) {
        // Stop fetching if response returns an error
        const route = await fetchSearchPage(query, page);
        if (!route) break;

        // Update total page count from response
        pageCount = clamp(route.page_count ?? 1, 1, CONFIG.search.maxPages);

        // Convert page results into standard format
        for (const result of route.results ?? []) {
            items.push(toQueueItem(result, query.type));
        }

        // Wait between pages to prevent rate limiting
        if (page < pageCount) await delay(CONFIG.delays.queuePaginationFetch);
    }

    return items;
}

function getCommentIconSvg(): string {
    return '<svg aria-hidden="true" class="better-gh-dash-queue-comment-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M1.75 1h8.5c.966 0 1.75.784 1.75 1.75v5.5A1.75 1.75 0 0 1 10.25 10H7.061l-2.574 2.573A1.458 1.458 0 0 1 2 11.543V10h-.25A1.75 1.75 0 0 1 0 8.25v-5.5C0 1.784.784 1 1.75 1ZM1.5 2.75v5.5c0 .138.112.25.25.25h1a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h3.5a.25.25 0 0 0 .25-.25v-5.5a.25.25 0 0 0-.25-.25h-8.5a.25.25 0 0 0-.25.25Zm13 2a.25.25 0 0 0-.25-.25h-.5a.75.75 0 0 1 0-1.5h.5c.966 0 1.75.784 1.75 1.75v5.5A1.75 1.75 0 0 1 14.25 12H14v1.543a1.458 1.458 0 0 1-2.487 1.03L9.22 12.28a.749.749 0 0 1 .326-1.275.749.749 0 0 1 .734.215l2.22 2.22v-2.19a.75.75 0 0 1 .75-.75h1a.25.25 0 0 0 .25-.25Z"></path></svg>';
}
