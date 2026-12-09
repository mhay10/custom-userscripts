import { delay, escapeHtml } from "@repo/common-utils";
import { CONFIG } from "../config";
import { LOGGER } from "../logger";
import { STATE } from "../state";
import { RepoData } from "../types";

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
        LOGGER.debug(`Fetching page ${pageNum} of repos...`);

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

/** Builds a collapsible category section containing a sorted list of repo links */
function buildCategoryHtml(category: string, repos: RepoData[], forceOpen: boolean): HTMLElement {
    const categoryElem = document.createElement("div");
    categoryElem.className = "better-gh-dash-repo-category";

    const repoList = repos
        .map(
            (repo) => `
                <li data-repo-name="${repo.name.toLowerCase()}">
                    ${repo.avatarSrc ? `<img src="${repo.avatarSrc}" width="16" height="16" alt="">` : ""}
                    <a href="${repo.href}">${escapeHtml(repo.path)}</a>
                </li>
            `
        )
        .join("");

    categoryElem.innerHTML = `
        <details ${forceOpen || category === "Personal" ? "open" : ""}>
            <summary data-category="${category}">${category} (${repos.length})</summary>
            <ul>
                ${repoList}
            </ul>
        </details>
    `;

    return categoryElem;
}

/** Gets the element that holds the repo groups, creating the search box and container when missing */
function getOrCreateRepoContainer(existingList: HTMLElement): HTMLElement | null {
    const existing = document.querySelector<HTMLElement>(CONFIG.selectors.categorizedRepoList);
    if (existing) {
        const groups = existing.querySelector<HTMLElement>(CONFIG.selectors.repoGroups);
        if (groups) {
            // Only the groups are cleared so the search box keeps its text and focus
            groups.innerHTML = "";
            return groups;
        }
        existing.remove();
    }

    if (!existingList.parentElement) return null;

    const container = document.createElement("div");
    container.setAttribute("id", CONFIG.selectors.categorizedRepoList.slice(1));

    const searchInput = document.createElement("input");
    searchInput.id = CONFIG.selectors.repoSearchInput.slice(1);
    searchInput.type = "search";
    searchInput.placeholder = "Search repositories";
    searchInput.setAttribute("aria-label", "Search repositories");
    searchInput.autocomplete = "off";
    searchInput.addEventListener("input", renderRepos);

    const groups = document.createElement("div");
    groups.id = CONFIG.selectors.repoGroups.slice(1);

    container.append(searchInput, groups);

    // Add newly created element to DOM
    existingList.parentElement.insertBefore(container, existingList);
    return groups;
}

/**
 * Groups repos by owner. Groups are sorted alphabetically with the current user's repos first,
 * and the repos in each group are sorted alphabetically
 */
function groupReposByOwner(repos: Iterable<RepoData>): Map<string, RepoData[]> {
    // Convert flat repo list into grouped sections
    const categories = new Map<string, RepoData[]>();
    for (const repo of repos) {
        const group = categories.get(repo.owner);
        if (group) group.push(repo);
        else categories.set(repo.owner, [repo]);
    }

    // Sort the grouped sections alphabetically with current user's repos first
    const sortedNames = Array.from(categories.keys()).sort((a, b) => {
        if (a === "Personal") return -1;
        if (b === "Personal") return 1;
        return a.localeCompare(b, undefined, { sensitivity: "base" });
    });

    // Sort the repos in each section alphabetically
    const sorted = new Map<string, RepoData[]>();
    for (const name of sortedNames) {
        const group = categories.get(name) ?? [];
        group.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
        sorted.set(name, group);
    }
    return sorted;
}

/** Groups the current repos by owner and renders them into the sidebar container */
function renderRepos(): void {
    // Get the existing repo list element
    const existingList = document.querySelector<HTMLElement>(CONFIG.selectors.repoList);
    if (!existingList?.parentElement) return;

    const categoriesElem = getOrCreateRepoContainer(existingList);
    if (!categoriesElem) return;

    // Narrow repos to those whose owner/name path contains the search text
    const query = document
        .querySelector<HTMLInputElement>(CONFIG.selectors.repoSearchInput)
        ?.value.trim()
        .toLowerCase();
    const repos = query
        ? Array.from(STATE.repos.values()).filter((repo) => repo.path.toLowerCase().includes(query))
        : STATE.repos.values();

    // Convert each group to HTML and add to DOM
    const docFrag = document.createDocumentFragment();
    groupReposByOwner(repos).forEach((groupRepos, category) => {
        docFrag.appendChild(buildCategoryHtml(category, groupRepos, !!query));
    });
    if (query && !docFrag.hasChildNodes()) {
        const empty = document.createElement("p");
        empty.className = "better-gh-dash-repo-empty";
        empty.textContent = "No matching repositories";
        docFrag.appendChild(empty);
    }
    categoriesElem.appendChild(docFrag);

    // Keep categories from closing due to GitHub's post-render logic
    if (query) keepAllCategoriesOpen(categoriesElem);
    else keepPersonalCategoryOpen(categoriesElem);
}

/** Tracks whether the user clicked the summary, which means a close is theirs and must stay */
function watchUserToggle(summary: HTMLElement | null): () => boolean {
    let userToggled = false;
    summary?.addEventListener("click", () => {
        userToggled = true;
    });
    return () => userToggled;
}

/** Re-opens a details element when it closes during the settle window, unless the user closed it */
function reopenWhileSettling(elem: HTMLDetailsElement, isUserToggled: () => boolean): void {
    // Track the start of the observation window
    const startedAt = performance.now();

    // Create mutation observer to watch for when the details tag is closed
    const observer = new MutationObserver(() => {
        // Only correct an unwanted close during the settle window
        if (elem.open) return;
        if (isUserToggled() || performance.now() - startedAt > CONFIG.delays.personalOpenSettle) {
            observer.disconnect();
            return;
        }
        elem.open = true;
    });
    observer.observe(elem, { attributes: true, attributeFilter: ["open"] });

    // Stop watching after the settle window
    setTimeout(() => observer.disconnect(), CONFIG.delays.personalOpenSettle);
}

/** Keeps every group open while searching, so GitHub's reflow can't close the matches */
function keepAllCategoriesOpen(container: HTMLElement): void {
    container.querySelectorAll<HTMLDetailsElement>("details").forEach((elem) => {
        reopenWhileSettling(elem, watchUserToggle(elem.querySelector("summary")));
    });
}

/** Re-opens the Personal group if GitHub's post-render reflow closes it within the settle window */
function keepPersonalCategoryOpen(container: HTMLElement): void {
    // Check for the personal details tag
    const personalElem = container.querySelector<HTMLDetailsElement>(
        CONFIG.selectors.personalRepoList
    );
    if (!personalElem) return;

    // A click on the summary is the user closing it, so stop correcting from then on
    const isUserToggled = watchUserToggle(personalElem.querySelector("summary"));
    reopenWhileSettling(personalElem, isUserToggled);
}
