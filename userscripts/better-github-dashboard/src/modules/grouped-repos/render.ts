import { escapeHtml } from "@repo/common-utils";
import { CONFIG } from "../../config";
import { STATE } from "../../state";
import { RepoData } from "../../types";
import { filterRepos, groupReposByOwner } from "./sorting";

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

/** Groups the current repos by owner and renders them into the sidebar container */
export function renderRepos(): void {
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
    const repos = query ? filterRepos(STATE.repos.values(), query) : STATE.repos.values();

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
