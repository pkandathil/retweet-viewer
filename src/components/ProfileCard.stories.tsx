import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { mockProfile } from "@/lib/mock/data";
import { ProfileCard } from "./ProfileCard";

const profile = mockProfile("story", 0);

const meta = {
  title: "Profile/ProfileCard",
  component: ProfileCard,
  args: { profile, onOpenMedia: fn(), onViewMore: fn() },
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
} satisfies Meta<typeof ProfileCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongName: Story = {
  args: { profile: { ...profile, name: "Maximiliana Featherstonehaugh-Wolfeschlegel", handle: "a_very_long_hn" } },
};

export const NoMedia: Story = { args: { profile: { ...profile, recentMedia: [] } } };

export const FewMedia: Story = { args: { profile: { ...profile, recentMedia: profile.recentMedia.slice(0, 4) } } };

export const Interactions: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /view more/i }));
    await expect(args.onViewMore).toHaveBeenCalledWith(args.profile);
    await userEvent.click(canvas.getAllByRole("button", { name: /open image|play video/i })[0]);
    await expect(args.onOpenMedia).toHaveBeenCalledWith(args.profile.recentMedia[0]);
  },
};
