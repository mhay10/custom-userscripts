import { defineConfig } from "vite";
import { resolve } from "path";
import { fileURLToPath } from "url";
import userscript from "vite-userscript-plugin";
import pkg from "./package.json" with { type: "json" };

const __dirname = resolve(fileURLToPath(import.meta.url), "..");

export default defineConfig({
    build: {
        outDir: "dist",
        // vite-userscript-plugin turns JS minification off, which also leaves inlined CSS unminified
        cssMinify: "lightningcss",
        lib: {
            entry: resolve(__dirname, "src/main.ts"),
            name: "LumoAiWideMode",
            fileName: "lumo-ai-wide-mode.user",
            formats: ["iife"],
        },
        rollupOptions: {
            output: {
                entryFileNames: "lumo-ai-wide-mode.user.js",
                chunkFileNames: "[name].js",
            },
        },
    },
    plugins: [
        userscript({
            entry: "src/main.ts",
            header: {
                // Userscript Details
                name: "Lumo Ai Wide Mode",
                version: pkg.version,
                description: "Makes Proton's Lumo AI chat area wider",
                author: "mhay10",
                icon: "https://www.google.com/s2/favicons?sz=64&domain=<CHANGE ME>",

                // Homepage/Update Info
                homepage: "https://github.com/mhay10/custom-userscripts",
                downloadURL:
                    "https://github.com/mhay10/custom-userscripts/releases/latest/download/<CHANGE ME>.user.js",
                updateURL:
                    "https://github.com/mhay10/custom-userscripts/releases/latest/download/<CHANGE ME>.meta.js",

                // Userscript Permissions
                match: "<CHANGE ME>",
                "run-at": "document-end",
            },
        }),
    ],
});
