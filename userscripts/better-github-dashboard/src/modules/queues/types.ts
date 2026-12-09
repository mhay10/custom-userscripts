import { Query } from "../../types";

export interface QueueConfig {
    title: string;
    query: Query;
}

/** The fields of GitHub's `blackbirdSearchRoute` search JSON that the queues read */
export interface SearchResult {
    number: number;
    hl_title: string;
    state: string;
    author_name: string;
    author_avatar_url: string;
    num_comments: number;
    created: string;
    repo: { repository: { owner_login: string; name: string } };
}

export interface SearchRoute {
    page_count?: number;
    results?: SearchResult[];
}
