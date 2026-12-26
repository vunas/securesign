// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import VerifyPage from "@/app/verify/page";
import { showAlert } from "@/lib/swal";

vi.mock("@/lib/swal", () => ({
  showAlert: vi.fn(),
}));

describe("VerifyPage", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("navigates to the encoded tracking record", async () => {
    const router = {
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      push: vi.fn(),
      replace: vi.fn(),
      prefetch: vi.fn(),
      bfcacheId: "",
    };
    vi.mocked(useRouter).mockReturnValue(router);
    render(<VerifyPage />);

    fireEvent.change(screen.getByLabelText("Mã tra cứu văn bằng"), {
      target: { value: "TRK/2026 001" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Tra cứu trạng thái/ }));

    expect(router.push).toHaveBeenCalledWith("/verify/TRK%2F2026%20001");
  });

  it("uploads a PDF and displays the validated signer result", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          is_valid: true,
          message: "Signature is valid",
          signer_info: {
            subject: "Demo Signer",
            issuer: "SecureSign CA",
            reason: "Credential issuance",
            has_tsa: true,
            is_entire_file: true,
          },
        }),
        { headers: { "content-type": "application/json" } },
      ),
    );
    const { container } = render(<VerifyPage />);
    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"]',
    );
    expect(input).not.toBeNull();
    if (!input) throw new Error("PDF file input was not rendered");
    const file = new File(["%PDF-1.7"], "signed.pdf", {
      type: "application/pdf",
    });

    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(
      screen.getByRole("button", { name: /Quét & Xác thực chữ ký/ }),
    );

    expect(await screen.findByText("CHỮ KÝ SỐ HỢP LỆ")).toBeInTheDocument();
    expect(screen.getByText("Demo Signer")).toBeInTheDocument();
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/verify/pdf",
        expect.objectContaining({
          method: "POST",
          body: expect.any(FormData),
        }),
      );
    });
    expect(showAlert).not.toHaveBeenCalled();
  });

  it("rejects a non-PDF upload before making a request", async () => {
    const { container } = render(<VerifyPage />);
    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"]',
    );
    if (!input) throw new Error("PDF file input was not rendered");

    fireEvent.change(input, {
      target: {
        files: [new File(["not pdf"], "notes.txt", { type: "text/plain" })],
      },
    });

    await waitFor(() => {
      expect(showAlert).toHaveBeenCalledWith(
        "Định dạng không hỗ trợ",
        "Vui lòng tải lên tệp định dạng PDF.",
        "error",
      );
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
