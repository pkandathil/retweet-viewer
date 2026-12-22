import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { createMockClient, type RetweetersClient } from "@/lib/client";
import { RetweetersApp } from "./RetweetersApp";

const POST = "https://x.com/username/status/1870000000000000000";
const never: RetweetersClient = {
  findRetweeters: () => new Promise(() => {}),
  getProfileMedia: () => new Promise(() => {}),
};

const meta = {
  title: "Pages/RetweetersApp",
  component: RetweetersApp,
  parameters: { layout: "fullscreen" },
  args: { client: createMockClient(400) },
} satisfies Meta<typeof RetweetersApp>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Start: Story = {};
export const Results: Story = { args: { initialUrl: POST } };
export const ResultsMobile: Story = { ...Results, globals: { viewport: { value: "mobile" } } };
export const Searching: Story = { args: { initialUrl: POST, client: never } };
export const NoRetweets: Story = { args: { initialUrl: "https://x.com/username/status/1" } };
export const NotEnoughRetweets: Story = { args: { initialUrl: "https://x.com/username/status/2" } };
export const RateLimited: Story = { args: { initialUrl: "https://x.com/username/status/3" } };

export const SearchFlow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText(/post url/i);

    await userEvent.type(input, "not a link");
    await userEvent.click(canvas.getByRole("button", { name: /find retweeters/i }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent(/isn.t a post link/i);

    await userEvent.clear(input);
    await userEvent.type(input, POST);
    await userEvent.click(canvas.getByRole("button", { name: /find retweeters/i }));
    const cards = await canvas.findAllByRole("button", { name: /view more from/i }, { timeout: 3000 });
    await expect(cards.length).toBeGreaterThan(0);
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};
