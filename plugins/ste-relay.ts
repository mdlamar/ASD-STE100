// STE relay for OpenCode (V1 plugin API, same style as intent-compiler.ts).
//
// When the ste-writing skill is active in a session, every subagent that session starts
// (the `task` tool) gets:
//   1. a lint pass on the task prompt the parent wrote. On the first try with problems,
//      the call is refused with the list, so the parent rewrites it in STE. A second try
//      goes through, with the problems noted, so it can never loop.
//   2. an appended protocol block: load the skill, reply in STE, and pass the same block
//      on to any subagent it starts (so the rule reaches every level).
//
// The skill turns on when:
//   - the agent loads it with the skill tool (name "ste-writing"), or
//   - the user writes #ste, "no slop", "be concise", "plain english" or "simplified technical english".
// #nost turns it off for the session.

const SKILL = "ste-writing";
const ON = /(#ste\b|\bno slop\b|\bbe concise\b|\bplain english\b|simplified technical english)/i;
const OFF = /#nost\b/i;
const MARK = "[STE-PROTOCOL]";

// Rules checked by the lint. Swap WORDS for your full dictionary when you have it as data.
const MAX_WORDS_PROCEDURAL = 20; // a sentence that tells someone to do something
const MAX_WORDS_DESCRIPTIVE = 25;
// From the ste-writing skill's own rules (WORDS section).
const WORDS: Record<string, string> = {
  begin: "start", commence: "start", initiate: "start", utilize: "use", utilise: "use", leverage: "use",
  facilitate: "help", ensure: "make sure", "prior to": "before", "subsequent to": "after",
  regarding: "about", concerning: "about", obtain: "get", acquire: "get", demonstrate: "show",
  additionally: "also", furthermore: "also", moreover: "also",
  "perform an": "(use the verb itself)", "it is important to note": "(remove)",
  seamless: "(remove)", robust: "(remove)", powerful: "(remove)", "cutting-edge": "(remove)",
  effortless: "(remove)", "world-class": "(remove)", "next-generation": "(remove)", revolutionary: "(remove)",
};
const PASSIVE = /\b(is|are|was|were|be|been|being)\s+(\w+ed|built|done|made|run|set|sent|written|given|taken|found|kept|shown|known)\b/gi;
const IMPERATIVE = /^(add|check|create|delete|do|find|fix|get|install|make|move|open|put|read|remove|replace|run|set|start|stop|test|update|use|write|look|keep|tell|report|return|list)\b/i;

const active = new Set<string>();
const blocked = new Map<string, number>(); // sessionID -> times refused for the current prompt

function sentences(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, " ") // code is not prose
    .replace(/`[^`]*`/g, "x")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^\s*([-*]|\d+[.)])\s+/, "").trim())
    .filter((s) => /[a-z]/i.test(s));
}

export function lint(text: string) {
  const problems: string[] = [];
  for (const s of sentences(text)) {
    const n = s.split(/\s+/).length;
    const limit = IMPERATIVE.test(s) ? MAX_WORDS_PROCEDURAL : MAX_WORDS_DESCRIPTIVE;
    if (n > limit) problems.push(`Too long (${n} words, max ${limit}): "${s.slice(0, 80)}${s.length > 80 ? "…" : ""}"`);
    for (const m of s.matchAll(PASSIVE)) problems.push(`Passive voice "${m[0]}": say who does it.`);
    if (s.includes(";")) problems.push(`Semicolon: write two sentences. "${s.slice(0, 60)}…"`);
    for (const m of s.matchAll(/\b\w+(n't|'re|'ll|'ve|'d|'m)\b/gi)) problems.push(`Contraction "${m[0]}": write it out.`);
  }
  const lower = " " + text.toLowerCase().replace(/```[\s\S]*?```/g, " ") + " ";
  for (const [w, r] of Object.entries(WORDS)) {
    if (new RegExp(`[^a-z]${w.replace(/ /g, "\\s+")}(s|es|d|ed|ing)?[^a-z]`).test(lower)) problems.push(`"${w}" → ${r}`);
  }
  return [...new Set(problems)].slice(0, 12);
}

function protocol() {
  return `

${MARK}
This task uses Simplified Technical English (STE).
1. Before you start, load the \`${SKILL}\` skill with the skill tool.
2. Write your final report in STE (STE-flavored mode). Check it with \`ste-lint\` if that command exists, as the skill says.
3. Put code, paths, commands and quoted text in backticks. STE rules do not apply inside them.
4. If you start a subagent, write its task in STE and copy this ${MARK} block to the end of its prompt.`;
}

export default async () => ({
  "chat.message": async (input: any, output: any) => {
    const text = (output.parts ?? [])
      .filter((p: any) => p.type === "text" && !p.synthetic)
      .map((p: any) => p.text)
      .join("\n");
    if (OFF.test(text)) active.delete(input.sessionID);
    else if (ON.test(text) || text.includes(MARK)) active.add(input.sessionID); // MARK: we are a subagent of an STE parent
  },

  "tool.execute.before": async (input: any, output: any) => {
    const args = output.args ?? {};
    if (input.tool === "skill" && String(args.name ?? args.skill ?? "").includes(SKILL)) {
      active.add(input.sessionID);
      return;
    }
    if (input.tool !== "task" || !active.has(input.sessionID) || typeof args.prompt !== "string") return;

    const body = args.prompt.split(MARK)[0];
    const problems = lint(body);
    const tries = blocked.get(input.sessionID) ?? 0;
    if (problems.length && tries === 0) {
      blocked.set(input.sessionID, 1);
      throw new Error(
        `STE check: rewrite this subagent task in Simplified Technical English, then call the task tool again.\n- ` +
          problems.join("\n- "),
      );
    }
    blocked.delete(input.sessionID);
    let prompt = body.trimEnd();
    if (problems.length) prompt += `\n\n(Note: the parent's task text still has ${problems.length} STE problems. Read it literally and ask if something is unclear.)`;
    output.args.prompt = prompt + protocol();
  },
});
