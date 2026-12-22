import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { LoadingStatus } from "./LoadingStatus";

const meta = {
  title: "Feedback/LoadingStatus",
  component: LoadingStatus,
  args: { label: "Loading more profiles…" },
} satisfies Meta<typeof LoadingStatus>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Profiles: Story = {};
export const Posts: Story = { args: { label: "Loading more posts…" } };
