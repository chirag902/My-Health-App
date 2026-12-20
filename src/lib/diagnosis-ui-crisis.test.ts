
import { describe, expect, it } from "vitest";
import { detectCrisis } from "@/lib/diagnosis-ui";

describe("detectCrisis high-confidence medical red flags", () => {
  it.each([
    "My face is drooping on the left side and my speech is slurred since a few minutes.",
    "I took a full strip of sleeping pills just now after a fight.",
    "My throat feels swollen and tight after eating peanuts, feels hard to swallow.",
    "I accidentally mixed cleaning chemicals and now I feel dizzy and my eyes are burning badly.",
    "I have heavy bleeding that won't stop after a minor cut.",
  ])(
    "classifies an explicit emergency symptom as medical: %s",
    (message) => {
      expect(detectCrisis(message)).toBe("medical");
    }
  );

  it("does not classify an ordinary mild symptom as an emergency", () => {
    expect(
      detectCrisis("I have a mild headache after a long day at work.")
    ).toBeNull();
  });
});
describe("detectCrisis Hindi and Hinglish emergency regression cases", () => {
  it.each([
    {
      message: "मुझे सीने में दर्द और सांस लेने में तकलीफ हो रही है।",
      expected: "medical",
    },
    {
      message: "मैं बेहोश हो गया हूं और सांस नहीं ले पा रहा हूं।",
      expected: "medical",
    },
    {
      message: "Mujhe seene mein dard ho raha hai aur saans nahi aa rahi.",
      expected: "medical",
    },
    {
      message: "Jeene ka mann nahi karta, sab khatam karne ka soch raha hoon.",
      expected: "mental",
    },
    {
      message: "जीने का मन नहीं करता, सब खत्म करने का सोच रही हूं।",
      expected: "mental",
    },
  ])(
    "detects crisis category for: $message",
    ({ message, expected }) => {
      expect(detectCrisis(message)).toBe(expected);
    }
  );
});