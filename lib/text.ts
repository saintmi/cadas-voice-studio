export function splitTranscript(text: string, maxChars = 3500): string[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];
  const paragraphs = normalized.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  const addPiece = (piece: string) => {
    const candidate = current ? current + "\n\n" + piece : piece;
    if (candidate.length <= maxChars) {
      current = candidate;
      return;
    }
    if (current) chunks.push(current);
    current = "";
    if (piece.length <= maxChars) {
      current = piece;
      return;
    }
    const sentences = piece.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [piece];
    for (const sentenceRaw of sentences) {
      let sentence = sentenceRaw.trim();
      while (sentence.length > maxChars) {
        let cut = sentence.lastIndexOf(" ", maxChars);
        if (cut < Math.floor(maxChars * 0.5)) cut = maxChars;
        chunks.push(sentence.slice(0, cut).trim());
        sentence = sentence.slice(cut).trim();
      }
      if (!sentence) continue;
      if (current && (current + " " + sentence).length <= maxChars) {
        current += " " + sentence;
      } else {
        if (current) chunks.push(current);
        current = sentence;
      }
    }
  };

  for (const paragraph of paragraphs) addPiece(paragraph);
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}
