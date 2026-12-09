import { clamp, delay } from "@repo/common-utils";
import { CONFIG } from "../../config";
import { Query, QueueItem } from "../../types";
import { SearchResult, SearchRoute } from "./types";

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

/** Fetches every page of a search query and returns its items */
export async function fetchQueueData(query: Query): Promise<QueueItem[]> {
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
