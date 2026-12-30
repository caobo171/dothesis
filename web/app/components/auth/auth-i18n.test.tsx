import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import ForgotPasswordPage from "../../forgot-password/page";
import { LocaleProvider } from "../../lib/i18n/LocaleProvider";

const apiFetch = vi.fn();

vi.mock("../../lib/api", () => ({
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

describe("auth screens follow the language", () => {
  test("labels and a shown error switch from vi to en", async () => {
    const user = userEvent.setup();
    apiFetch.mockRejectedValue({ body: { error: { code: "mail_send_failed" } } });
    render(
      <LocaleProvider initialLocale="vi" hasCookie>
        <ForgotPasswordPage />
      </LocaleProvider>,
    );

    await user.type(screen.getByLabelText("Email"), "student@example.com");
    await user.click(screen.getByRole("button", { name: "Gửi liên kết đặt lại" }));
    expect(apiFetch).toHaveBeenCalledWith("/auth/forgot-password", {
      method: "POST",
      body: { email: "student@example.com", locale: "vi" },
    });
    expect(await screen.findByText(/Không gửi được email đặt lại/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ngôn ngữ: Tiếng Việt" }));
    await user.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
    expect(screen.getByText(/Could not send the reset email/)).toBeInTheDocument();
  });
});
