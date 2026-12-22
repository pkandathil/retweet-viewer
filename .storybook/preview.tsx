import type { Preview } from "@storybook/nextjs-vite";
import { fontVariables } from "../src/app/fonts";
import "../src/app/globals.css";

const preview: Preview = {
  parameters: {
    layout: "padded",
    backgrounds: {
      options: {
        canvas: { name: "Page", value: "#e1e5ee" },
        card: { name: "Card", value: "#ffffff" },
      },
    },
    controls: { matchers: { color: /(background|color)$/i } },
    a11y: { test: "error" },
    viewport: {
      options: {
        mobile: { name: "Phone (390)", styles: { width: "390px", height: "844px" }, type: "mobile" },
        desktop: { name: "Desktop (1280)", styles: { width: "1280px", height: "900px" }, type: "desktop" },
      },
    },
  },
  initialGlobals: { backgrounds: { value: "canvas" } },
  decorators: [
    (Story) => (
      <div className={`${fontVariables} font-sans text-ink`}>
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
};

export default preview;
