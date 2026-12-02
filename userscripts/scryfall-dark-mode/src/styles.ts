import { LOGGER } from "./logger";
import variablesStyles from "../lib/styles/variables.css?inline";
import globalStyles from "../lib/styles/global.css?inline";
import advancedStyles from "../lib/styles/advanced.css?inline";
import docsStyles from "../lib/styles/docs.css?inline";
import docsSyntaxStyles from "../lib/styles/docs-syntax.css?inline";
import searchStyles from "../lib/styles/search.css?inline";
import setsStyles from "../lib/styles/sets.css?inline";
import cardStyles from "../lib/styles/card.css?inline";
import teamStyles from "../lib/styles/team.css?inline";
import donateStyles from "../lib/styles/donate.css?inline";
import contactStyles from "../lib/styles/contact.css?inline";
import botsStyles from "../lib/styles/bots.css?inline";
import blogStyles from "../lib/styles/blog.css?inline";

// Concatenate all stylesheets together
const darkModeStyles = [
    variablesStyles,
    globalStyles,
    advancedStyles,
    docsStyles,
    docsSyntaxStyles,
    searchStyles,
    setsStyles,
    cardStyles,
    teamStyles,
    donateStyles,
    contactStyles,
    botsStyles,
    blogStyles,
].join("\n");

const STYLE_ID = "scryfall-dark-mode-styles";

let adoptedSheet: CSSStyleSheet | null = null;
let styleElement: HTMLStyleElement | null = null;

/**
 * Adds the dark mode CSS to the page. Scryfall's CSP has no `unsafe-inline`, so Chromium drops an inline
 * `<style>` tag. A constructed stylesheet is not covered by that rule, so it goes first. The `<style>` tag
 * is the fallback for browsers or script sandboxes that reject constructed sheets.
 */
export function injectStyles(): boolean {
    try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(darkModeStyles);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        adoptedSheet = sheet;
        return true;
    } catch (error) {
        LOGGER.debug("Constructed stylesheet unavailable, falling back to a <style> tag:", error);
    }

    const head = document.head || document.documentElement;
    if (!head) {
        return false;
    }

    styleElement = document.createElement("style");
    styleElement.id = STYLE_ID;
    styleElement.textContent = darkModeStyles;
    head.prepend(styleElement);
    return true;
}

/** Turns the injected dark mode CSS on or off. */
export function setStylesEnabled(enabled: boolean): void {
    if (adoptedSheet) {
        adoptedSheet.disabled = !enabled;
    } else if (styleElement) {
        styleElement.disabled = !enabled;
    }
}
