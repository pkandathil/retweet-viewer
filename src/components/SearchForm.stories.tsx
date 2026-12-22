import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { SearchForm, type SearchFormProps } from "./SearchForm";

/** Holds the input's value so the controls stay usable. */
function Stateful(props: SearchFormProps) {
  const [value, setValue] = useState(props.value);
  return <SearchForm {...props} value={value} onChange={(v) => { setValue(v); props.onChange(v); }} />;
}

const meta = {
  title: "Search/SearchForm",
  component: SearchForm,
  render: (args) => <Stateful {...args} />,
  args: { value: "", onChange: fn(), onSubmit: fn(), pending: false, error: null },
  parameters: { layout: "centered" },
  decorators: [(Story) => <div className="w-[min(760px,90vw)]"><Story /></div>],
} satisfies Meta<typeof SearchForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const Filled: Story = { args: { value: "https://x.com/username/status/1870000000000000000" } };
export const Pending: Story = { args: { ...Filled.args, pending: true } };
export const InvalidUrl: Story = { args: { value: "not a link", error: "invalid_url" } };
export const NoRetweets: Story = { args: { ...Filled.args, error: "no_retweets" } };
export const RateLimited: Story = { args: { ...Filled.args, error: "rate_limited" } };

export const SubmitsTypedUrl: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText(/post url/i), "x.com/user/status/42");
    await userEvent.click(canvas.getByRole("button", { name: /find retweeters/i }));
    await expect(args.onSubmit).toHaveBeenCalledWith("x.com/user/status/42");
  },
};
