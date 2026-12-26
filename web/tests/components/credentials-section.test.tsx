// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CredentialsSection from "@/app/dashboard/_components/CredentialsSection";
import type { CredentialItem } from "@/app/dashboard/_lib/types";

const credentials: CredentialItem[] = [
  {
    id: 1,
    name: "Bachelor of Science",
    hash: "hash-a",
    size: 1024,
    tracking_id: "TRACK-ISSUED",
    credential_number: "CERT-001",
    recipient_name: "Alice Nguyen",
    status: "ISSUED",
    revocation_reason: null,
  },
  {
    id: 2,
    name: "Master of Arts",
    hash: "hash-b",
    size: 2048,
    tracking_id: "TRACK-REVOKED",
    credential_number: "CERT-002",
    recipient_name: "Bob Tran",
    status: "REVOKED",
    revocation_reason: "Superseded",
  },
];

describe("CredentialsSection", () => {
  it("filters by recipient and credential status", () => {
    render(
      <CredentialsSection
        credentials={credentials}
        canRevokeCredentials={false}
      />,
    );

    fireEvent.change(
      screen.getByPlaceholderText("Tìm người nhận, số hiệu, mã..."),
      { target: { value: "alice" } },
    );
    expect(screen.getByText("CERT-001")).toBeInTheDocument();
    expect(screen.queryByText("CERT-002")).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText("Tìm người nhận, số hiệu, mã..."),
      { target: { value: "" } },
    );
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "REVOKED" },
    });

    expect(screen.getByText("CERT-002")).toBeInTheDocument();
    expect(screen.queryByText("CERT-001")).not.toBeInTheDocument();
  });

  it("renders a useful empty state when no credentials match", () => {
    render(
      <CredentialsSection
        credentials={credentials}
        canRevokeCredentials={false}
      />,
    );

    fireEvent.change(
      screen.getByPlaceholderText("Tìm người nhận, số hiệu, mã..."),
      { target: { value: "not-found" } },
    );

    expect(
      screen.getByText("Không tìm thấy văn bằng phù hợp."),
    ).toBeInTheDocument();
  });
});
