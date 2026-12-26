// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AgreementGenerator from "../app/agreement-generator.jsx";

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const said = () => screen.getByRole("status").textContent;
const openDraft = () => { render(<AgreementGenerator />); press(/Next: Select Clauses/); press(/Preview Agreement/); };
const clipboard = (writeText) => Object.defineProperty(navigator, "clipboard", { configurable: true, value: writeText && { writeText } });

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); delete navigator.clipboard; });

describe("the Copy button in Agreement Generator", () => {
  it("says Copied only after the copy worked, and forgets it when the draft changes", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    clipboard(writeText);
    openDraft();
    expect(said()).toBe("");
    press("Copy");
    await waitFor(() => expect(said()).toBe("Copied."));
    expect(writeText.mock.calls[0][0]).toContain("MEDIATION SETTLEMENT AGREEMENT");
    press("Edit");
    press(/Preview Agreement/);
    expect(said()).toBe("");
  });

  it.each([["refuses", () => Promise.reject(new Error("NotAllowedError"))], ["is missing", undefined]])("says so when the clipboard %s", async (_how, writeText) => {
    clipboard(writeText);
    openDraft();
    press("Copy");
    await waitFor(() => expect(said()).toBe("The copy did not work. Press Download instead."));
  });
});
