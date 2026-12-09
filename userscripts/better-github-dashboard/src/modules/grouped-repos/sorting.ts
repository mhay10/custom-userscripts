import { RepoData } from "../../types";
import { RepoGroups } from "./types";

/** Keeps the repos whose owner/name path contains the query, case-insensitively */
export function filterRepos(repos: Iterable<RepoData>, query: string): RepoData[] {
    const needle = query.trim().toLowerCase();
    return Array.from(repos).filter((repo) => repo.path.toLowerCase().includes(needle));
}

/**
 * Groups repos by owner. Groups are sorted alphabetically with the current user's repos first,
 * and the repos in each group are sorted alphabetically
 */
export function groupReposByOwner(repos: Iterable<RepoData>): RepoGroups {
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
    const sorted: RepoGroups = new Map();
    for (const name of sortedNames) {
        const group = categories.get(name) ?? [];
        group.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
        sorted.set(name, group);
    }
    return sorted;
}
