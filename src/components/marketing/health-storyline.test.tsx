
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import HealthStoryline from "./health-storyline";

afterEach(cleanup);

describe("HealthStoryline demo", () => {
  it("starts with clearly labelled synthetic symptom information", () => {
    render(<HealthStoryline />);

    expect(screen.getByText(/synthetic demo only/i)).toBeTruthy();

    const fatigue = screen.getByRole("radio", {
      name: /feeling unusually tired/i,
    }) as HTMLInputElement;

    expect(fatigue.checked).toBe(true);
    expect(screen.getAllByRole("radio")).toHaveLength(3);
  });

  it("uses a native symptom radio group and updates the sample note", () => {
    render(<HealthStoryline />);

    const radios = screen.getAllByRole("radio");

    expect(radios.every((radio) => radio instanceof HTMLInputElement)).toBe(true);

    const names = radios.map(
      (radio) => (radio as HTMLInputElement).name,
    );

    expect(new Set(names).size).toBe(1);

    const sleep = screen.getByRole("radio", {
      name: /difficulty sleeping/i,
    }) as HTMLInputElement;

    fireEvent.click(sleep);

    expect(sleep.checked).toBe(true);

    expect(
      (screen.getByRole("radio", {
        name: /feeling unusually tired/i,
      }) as HTMLInputElement).checked,
    ).toBe(false);

    expect(
      screen.getByText(/my sleep has been irregular this week/i),
    ).toBeTruthy();
  });

  it("uses native lab measurement radio cards and updates the report", () => {
    render(<HealthStoryline />);

    fireEvent.click(
      screen.getByRole("button", { name: /lab report/i }),
    );

    const radios = screen.getAllByRole("radio");

    expect(radios).toHaveLength(3);

    const names = radios.map(
      (radio) => (radio as HTMLInputElement).name,
    );

    expect(new Set(names).size).toBe(1);

    const vitaminD = screen.getByRole("radio", {
      name: /vitamin d/i,
    }) as HTMLInputElement;

    fireEvent.click(vitaminD);

    expect(vitaminD.checked).toBe(true);
    expect(screen.getAllByText("18 ng/mL")).toHaveLength(2);

    expect(
      screen.getByText(/below the sample report's stated reference range/i),
    ).toBeTruthy();
  });

  it("uses native explanation radio cards and updates the answer", () => {
    render(<HealthStoryline />);

    fireEvent.click(
      screen.getByRole("button", { name: /explanation/i }),
    );

    const radios = screen.getAllByRole("radio");

    expect(radios).toHaveLength(3);

    const names = radios.map(
      (radio) => (radio as HTMLInputElement).name,
    );

    expect(new Set(names).size).toBe(1);

    const limits = screen.getByRole("radio", {
      name: /what can ai not conclude/i,
    }) as HTMLInputElement;

    fireEvent.click(limits);

    expect(limits.checked).toBe(true);

    expect(
      screen.getByText(/cannot confirm a medical condition/i),
    ).toBeTruthy();

    expect(
      screen.getByText(/prewritten demonstration content/i),
    ).toBeTruthy();
  });

  it("keeps all three radio groups independent", () => {
    render(<HealthStoryline />);

    const symptom = screen.getAllByRole("radio");

    const symptomName = (symptom[0] as HTMLInputElement).name;

    fireEvent.click(
      screen.getByRole("button", { name: /lab report/i }),
    );

    const reportRadios = screen.getAllByRole("radio");
    const reportName = (reportRadios[0] as HTMLInputElement).name;

    expect(reportName).not.toBe(symptomName);

    fireEvent.click(
      screen.getByRole("button", { name: /explanation/i }),
    );

    const questionRadios = screen.getAllByRole("radio");
    const questionName = (questionRadios[0] as HTMLInputElement).name;

    expect(questionName).not.toBe(symptomName);
    expect(questionName).not.toBe(reportName);
  });

  it("supports temporary journal editing and reset", () => {
    render(<HealthStoryline />);

    fireEvent.click(
      screen.getByRole("button", { name: /journal/i }),
    );

    const field = screen.getByLabelText(
      /edit this temporary journal note/i,
    ) as HTMLTextAreaElement;

    fireEvent.change(field, {
      target: { value: "Temporary visitor note" },
    });

    expect(field.value).toBe("Temporary visitor note");

    fireEvent.click(
      screen.getByRole("button", { name: /reset demo/i }),
    );

    expect(
      screen.getByRole("button", { name: /symptom/i }),
    ).toBeTruthy();

    expect(
      (screen.getByRole("radio", {
        name: /feeling unusually tired/i,
      }) as HTMLInputElement).checked,
    ).toBe(true);
  });

  it("preserves stage navigation", () => {
    render(<HealthStoryline />);

    fireEvent.click(
      screen.getByRole("button", { name: /lab report/i }),
    );

    expect(
      screen.getByText(/explore a sample measurement/i),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: /^back$/i }),
    );

    expect(
      screen.getByText(/choose a sample entry/i),
    ).toBeTruthy();
  });
});
