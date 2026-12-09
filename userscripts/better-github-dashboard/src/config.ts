import { Config } from "./types";

export const CONFIG: Config = {
    selectors: {
        // Dashboard selectors
        mainFeed: '#dashboard > div[class="news"]',

        // Copilot selectors
        copilotElems: '.copilotPreview__container, react-partial[partial-name*="copilot"]',

        // Sidebar Repo selectors
        repoList: 'nav[data-testid="dashboard-repositories"]',
        repoPaginationForm: "form.js-ajax-pagination, form.js-more-repos-form",
        repoPaginationNext: 'input[name="repos_cursor"]',
        sideShowMoreButton: 'button[data-testid="dynamic-side-panel-items-show-more"]',

        // Custom UI selectors
        categorizedRepoList: "#better-gh-dash-repos-list",
        repoSearchInput: "#better-gh-dash-repo-search",
        repoGroups: "#better-gh-dash-repo-groups",
        personalRepoList: 'details:has(> summary[data-category="Personal"])',
    },
    delays: {
        mutObserverDebounce: 150,
        repoPaginationFetch: 300,
        personalOpenSettle: 3000,
        queuePaginationFetch: 100,
    },
    pagination: {
        endpoint: "/dashboard/ajax_my_repositories",
        location: "left",
        maxPages: 50,
    },
    search: {
        endpoint: "/search",
        maxPages: 3,
    },
    queries: {
        reviewRequestedPRs: {
            query: "is:open is:pr review-requested:@me archived:false sort:updated-desc",
            type: "pullrequests",
        },
        authoredPRs: {
            query: "is:open is:pr author:@me archived:false sort:updated-desc",
            type: "pullrequests",
        },
        assignedIssues: {
            query: "is:open is:issue assignee:@me archived:false sort:updated-desc",
            type: "issues",
        },
    },
};
