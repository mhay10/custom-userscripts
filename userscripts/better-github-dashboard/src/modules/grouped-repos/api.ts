import { delay } from "@repo/common-utils";
import { CONFIG } from "../../config";
import { STATE } from "../../state";
import { RepoData } from "../../types";
import { renderRepos } from "./render";

/** Requests one page of repos and parses it; returns `null` when the response is an error */
async function fetchRepoPage(pageNum: number): Promise<Document | null> {
    const params = new URLSearchParams({
        location: CONFIG.pagination.location,
        repos_cursor: "" + pageNum,
    });
    const response = await fetch(`${CONFIG.pagination.endpoint}?${params}`, {
        headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    if (!response.ok) return null;

    return new DOMParser().parseFromString(await response.text(), "text/html");
}

/** Parses every repo list item in a fetched page into state */
function collectRepos(page: Document): void {
    page.querySelectorAll("li").forEach((li) => {
        const data = parseRepoNode(li);
        if (data) STATE.repos.set(data.path, data);
    });
}

/** Fetches all paginated repo pages, rendering the sidebar incrementally as each arrives */
export async function injectCategorizedRepos(): Promise<void> {
    // Don't request more repos if already being requested
    if (STATE.paginationComplete) return;

    // Loop while the form cursor exists
    let lastPage = false;
    for (let pageNum = 1; pageNum <= CONFIG.pagination.maxPages && !lastPage; pageNum++) {
        // Stop fetching if the response returns an error
        const html = await fetchRepoPage(pageNum);
        if (!html) break;

        collectRepos(html);

        // Render updated repo data
        renderRepos();

        // Check if another page of repos exists
        lastPage = !html.querySelector(CONFIG.selectors.repoPaginationNext);

        // Wait to avoid rate limiting
        if (!lastPage) {
            await delay(CONFIG.delays.repoPaginationFetch);
        }
    }

    // Update fetch state flags
    STATE.paginationComplete = true;
}

/** Strips the origin and leading slash from a repo href */
function normalizeRepoPath(href: string): string {
    return href
        .replace(/^https?:\/\/[^\/]+/, "") // Remove https:// url portion
        .replace(/^\//, ""); // Remove starting slashes
}

/** Returns the category label for a repo owner, using "Personal" for the current user's repos */
function getOwnerLabel(owner: string): string {
    return owner.toLowerCase() === STATE.currentUser ? "Personal" : owner;
}

/**
 * Extracts repo owner, name, path, and avatar from a sidebar repo list node
 *
 * @param node - A candidate list item from the repo sidebar HTML
 * @returns The parsed repo data, or `null` if the node has no repository link
 * or the link path lacks both an owner and repo name
 */
function parseRepoNode(node: HTMLElement): RepoData | null {
    // Get link conatiner
    const linkElem = node.querySelector('a[data-hovercard-type="repository"]');
    if (!linkElem) return null;

    // Cleanup URL to not be absolute or have a leading slash
    const rawHref = linkElem.getAttribute("href") || "";
    const cleanPath = normalizeRepoPath(rawHref);

    // Split URL into parts and make sure that enough exist
    const parts = cleanPath.split("/");
    if (parts.length < 2) return null;
    const repoOwner = parts[0];
    const repoName = parts[1];

    // Get avatar image src
    const imgElem = node.querySelector("img.avatar, img.avatar-small");
    const avatarSrc = imgElem?.getAttribute("src") ?? "";

    // Return parsed object
    return {
        name: repoName,
        owner: getOwnerLabel(repoOwner),
        path: cleanPath,
        href: rawHref,
        avatarSrc: avatarSrc,
    };
}
