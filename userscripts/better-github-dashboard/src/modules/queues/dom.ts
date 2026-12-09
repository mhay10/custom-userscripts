import { escapeHtml, formatRelativeTime } from "@repo/common-utils";
import commentIconSvg from "../../../lib/commentIcon.svg?raw";
import { QueueItem } from "../../types";
import { QueueConfig } from "./types";

/** Removes any existing queues from previous page loads */
export function clearQueues(): void {
    document.querySelectorAll(".better-gh-dash-queue").forEach((elem) => elem.remove());
}

/** Inserts an empty queue before the anchor for each config, for progressive item adding */
export function insertPlaceholders(configs: QueueConfig[], anchor: Element): HTMLElement[] {
    return configs.map(({ title }) => {
        const emptyQueue = buildQueueHtml(title, []);
        anchor.insertAdjacentElement("beforebegin", emptyQueue);
        return emptyQueue;
    });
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

export function buildQueueHtml(title: string, items: QueueItem[]): HTMLElement {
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
            ${item.numComments > 0 ? `<span class="better-gh-dash-queue-item-comments">${commentIconSvg} ${item.numComments}</span>` : ""}
        </div>
    `;
    return link;
}
