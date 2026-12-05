import { splitTranscript } from "./text";

export type DialogueUnit = { text: string; voice: string };

export function parseDialogue(
  text: string,
  defaultVoice: string,
  teacherVoice: string,
  studentVoice: string,
  maxChars = 3500
): DialogueUnit[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map(line => line.trim()).filter(Boolean);
  const units: DialogueUnit[] = [];
  for (const line of lines) {
    const match = /^([A-Za-z][A-Za-z0-9 _-]{0,24}):\s*(.+)$/.exec(line);
    const speaker = match?.[1].trim().toLowerCase();
    const value = (match?.[2] ?? line).trim();
    const voice = speaker === "teacher" || speaker === "narrator"
      ? teacherVoice
      : speaker === "student" || speaker === "learner"
        ? studentVoice
        : defaultVoice;
    for (const part of splitTranscript(value, maxChars)) units.push({ text: part, voice });
  }
  return units;
}
