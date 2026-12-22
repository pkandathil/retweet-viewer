import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { StatGrid } from "./StatGrid";

const meta = {
  title: "Profile/StatGrid",
  component: StatGrid,
  args: { profile: { followers: 12_400, following: 812, tweets: 3_240 }, tone: "muted" },
  decorators: [(Story) => <div className="max-w-80 rounded-3xl bg-surface p-5"><Story /></div>],
} satisfies Meta<typeof StatGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnCard: Story = {};
export const OnPage: Story = {
  args: { tone: "surface" },
  decorators: [(Story) => <div className="bg-canvas p-5"><Story /></div>],
};
/** Under 10,000 shows in full; above that, compact. */
export const LargeNumbers: Story = { args: { profile: { followers: 1_240_000, following: 9_999, tweets: 104_000 } } };
