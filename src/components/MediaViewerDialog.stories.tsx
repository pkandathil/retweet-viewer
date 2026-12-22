import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { mockMediaItem } from "@/lib/mock/data";
import { MediaViewerDialog } from "./MediaViewerDialog";

const meta = {
  title: "Media/MediaViewerDialog",
  component: MediaViewerDialog,
  tags: ["!autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    item: { ...mockMediaItem("story", 0), kind: "image", durationSeconds: undefined },
    onClose: fn(),
    onFindRetweeters: fn(),
  },
} satisfies Meta<typeof MediaViewerDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Image: Story = {};
export const Video: Story = {
  args: { item: { ...mockMediaItem("story", 1), kind: "video", width: 1280, height: 720, durationSeconds: 14 } },
};
export const MobileVideo: Story = { ...Video, globals: { viewport: { value: "mobile" } } };
