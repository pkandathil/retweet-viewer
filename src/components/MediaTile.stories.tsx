import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { mockMediaItem } from "@/lib/mock/data";
import { MediaTile } from "./MediaTile";

const image = { ...mockMediaItem("story", 0), kind: "image" as const, durationSeconds: undefined };
const video = { ...mockMediaItem("story", 1), kind: "video" as const, durationSeconds: 62, placeholderColor: "#9FBBBE" };

const meta = {
  title: "Media/MediaTile",
  component: MediaTile,
  args: { item: image, position: 1, onOpen: fn(), size: "sm" },
  decorators: [(Story) => <div className="w-28"><Story /></div>],
} satisfies Meta<typeof MediaTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Image: Story = {};
export const Video: Story = { args: { item: video } };
export const LargeVideo: Story = {
  args: { item: video, size: "md" },
  decorators: [(Story) => <div className="w-45"><Story /></div>],
};
