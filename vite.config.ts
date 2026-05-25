import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react(), tailwindcss()],
	base:
		process.env.GITHUB_PAGES === "true"
			? "/ts-event-sourcing-visual-demo/"
			: "/",
});
