import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { createMockClient } from "@/lib/client";
import { mockProfile } from "@/lib/mock/data";
import { ProfileMediaDialog } from "./ProfileMediaDialog";

const meta = {
  title: "Profile/ProfileMediaDialog",
  component: ProfileMediaDialog,
  // Modal dialogs take over the page, so keep them off the docs page.
  tags: ["!autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    profile: mockProfile("story", 3),
    client: createMockClient(500),
    onClose: fn(),
    onOpenMedia: fn(),
  },
} satisfies Meta<typeof ProfileMediaDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = { globals: { viewport: { value: "desktop" } } };
/** A bottom sheet on phones. */
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
/** The first page never arrives: the card's media shows meanwhile. */
export const Loading: Story = {
  args: { client: { findRetweeters: () => new Promise(() => {}), getProfileMedia: () => new Promise(() => {}) } },
};
