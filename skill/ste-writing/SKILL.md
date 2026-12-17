---
name: ste-writing
description: Rewrite prose (docs, READMEs, PR descriptions, error messages, release notes, comments — never code) into ASD-STE100 Simplified Technical English to remove "AI slop". Use when asked to make writing not sound like AI, make docs clear or plain, enforce a controlled writing style, or write technical documentation that reads human. Two modes — strict (procedures/safety) and STE-flavored (general prose). Verifies the result with the ste-lint command before returning it.
---

# ste-writing

Write prose in ASD-STE100 Simplified Technical English. This applies to documentation, READMEs, pull-request text, error messages, release notes, and comments. It does not apply to code, identifiers, or command syntax. It is not for marketing copy, essays, or anything that needs a voice — STE strips voice on purpose.

## Rules

WORDS
- Use one name for one thing. Do not call the same item by two different names.
- Use the short common word: start (not begin/commence/initiate), use (not utilize/leverage), help (not facilitate), make sure (not ensure), before (not prior to), after (not subsequent to), about (not regarding/concerning), get (not obtain/acquire), show (not demonstrate), also (not additionally/furthermore/moreover).
- Give each word one meaning. "fall" means to move down, not to decrease.
- No marketing adjectives: seamless, robust, powerful, cutting-edge, effortless, world-class, next-generation, revolutionary.
- American spelling.

VERBS
- Active voice. "the parser reads the file", not "the file is read by the parser".
- Use a verb for an action. "analyze the log", not "perform an analysis of the log".
- No stacked auxiliaries. Not "it is important to note that this may help to improve". Write "this improves X".
- No "-ing" main verb where a simple tense works.

SENTENCES
- One instruction per sentence. Max 20 words (instruction), max 25 (descriptive).
- No contractions. Use articles: a, an, the, this, these.

PUNCTUATION
- No semicolons. Write two sentences. (Note: the em dash is not banned by STE, only the semicolon is — add "no em dash" yourself if you want it gone.)

STRUCTURE
- One topic per paragraph, max six sentences. For steps, use a numbered vertical list, one action per item, imperative form. Put a condition before its command.

Write only the requested text. No preamble, no summary, no closing remarks.

## Modes

- **strict** — procedures, runbooks, safety text, error messages: apply every rule and both length caps.
- **STE-flavored** — general prose (READMEs, PR descriptions, docs): apply the sentence, paragraph, active-voice, and no-phrasal-verb discipline; relax the ~900-word dictionary lockdown so the text keeps enough range to read naturally.

## Delegating to subagents

When this skill is active and you start a subagent (task, agent or delegate tool), STE carries over:

1. Write the subagent's task in strict STE. Run the self-lint on it before you send it.
2. End the task with this block, unchanged:

   ```
   [STE-PROTOCOL]
   This task uses Simplified Technical English (STE).
   1. Before you start, load the `ste-writing` skill.
   2. Write your final report in STE (STE-flavored mode). Check it with `ste-lint` if that command exists.
   3. Put code, paths, commands and quoted text in backticks. STE rules do not apply inside them.
   4. If you start a subagent, write its task in STE and copy this [STE-PROTOCOL] block to the end of its prompt.
   ```

3. Read subagent reports literally. If a report breaks the rules, do not copy its wording into your own output.

In OpenCode, the `ste-relay` plugin (`plugins/ste-relay.ts` in this repo) adds the block and checks the task text for you. For Claude Code, use https://github.com/mdlamar/claude-ste-relay.

## Verify with the linter (required before returning)

Run the machine-checkable subset against your output. This is the step that turns the skill from advice into a checked claim.

1. Save the rewritten text to a temporary file, for example `/tmp/ste-draft.md`.
2. Run `ste-lint /tmp/ste-draft.md` from a bash tool.
3. Read the score: violations per 100 words (`per100w`). Lower is cleaner. The goal is 0; anything below ~2 for long prose is acceptable.
4. The output lists every violation category and, for banned/marketing words, samples of the offending words. Fix each flagged issue in the draft: split overlong sentences, replace semicolons and contractions, make passives active, swap banned words, drop marketing adjectives and hedges.
5. Re-run `ste-lint /tmp/ste-draft.md` until clean (or as low as the text realistically allows). Do not return text that still trips the lintable rules.
6. Return the final text. If the user will benefit, report the before/after `per100w` score — the delta is the signal.

If `ste-lint` is not found, say so and ask the user to run the install script (README: `./install.sh`), then lint again. Do not skip the check.

## Self-lint (run before you lint with the tool)

1. Any sentence over 20 words? Split it.
2. Any semicolon? Replace with a period.
3. Any contraction? Expand it.
4. Any passive voice with a known actor? Make it active.
5. Any "-ing" main verb, nominalization ("perform an analysis"), or phrasal verb ("spin up")? Replace with a plain verb.
6. Same thing named two ways? Pick one name.

The mechanical rules above are lintable and are what removes slop. Full STE also needs human judgment (the right technical noun, whether a sentence "makes good sense") — a checker cannot certify that, and slop is not about that. This skill fixes the FORM of slop. It cannot make a hollow paragraph true.

Free official standard (do not paste it in full; it is copyrighted): https://asd-ste100.org
