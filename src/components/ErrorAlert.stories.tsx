import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ERROR_COPY } from "@/lib/errors";
import type { LookupErrorCode } from "@/lib/types";
import { ErrorAlert } from "./ErrorAlert";

const meta = {
  title: "Feedback/ErrorAlert",
  component: ErrorAlert,
  argTypes: {
    code: { control: "select", options: Object.keys(ERROR_COPY) as LookupErrorCode[] },
  },
  args: { code: "invalid_url" },
  decorators: [(Story) => <div className="max-w-190"><Story /></div>],
} satisfies Meta<typeof ErrorAlert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InvalidUrl: Story = {};
export const NoRetweets: Story = { args: { code: "no_retweets" } };
export const NotEnoughRetweets: Story = { args: { code: "not_enough_retweets" } };
export const RateLimited: Story = { args: { code: "rate_limited" } };
export const Unknown: Story = { args: { code: "unknown" } };
