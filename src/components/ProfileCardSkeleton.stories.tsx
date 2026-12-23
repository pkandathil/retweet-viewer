import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ProfileCardSkeleton } from "./ProfileCardSkeleton";

const meta = {
  title: "Profile/ProfileCardSkeleton",
  component: ProfileCardSkeleton,
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
} satisfies Meta<typeof ProfileCardSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
