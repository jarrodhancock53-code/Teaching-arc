/** Renders track drafts as readable documents. Used by the review screen, the export preview and the markdown download. */
import type { TrackContent } from "@/lib/schemas/ai";

export interface DocBlock {
  type: "h1" | "h2" | "h3" | "p" | "li";
  text: string;
}

const h1 = (text: string): DocBlock => ({ type: "h1", text });
const h2 = (text: string): DocBlock => ({ type: "h2", text });
const h3 = (text: string): DocBlock => ({ type: "h3", text });
const p = (text: string): DocBlock => ({ type: "p", text });
const li = (text: string): DocBlock => ({ type: "li", text });
const ul = (items: string[]): DocBlock[] => items.filter(Boolean).map(li);

export function draftBlocks(c: TrackContent): DocBlock[] {
  const out: DocBlock[] = [];
  switch (c.track) {
    case "sunday": {
      out.push(h1(`Sunday: ${c.passage}`), p(c.mode === "outline" ? "Mode: research and outline" : "Mode: research only"));
      if (c.background.length) out.push(h2("Background"), ...ul(c.background));
      if (c.word_notes.length) out.push(h2("Word notes"), ...ul(c.word_notes.map((w) => `${w.term}: ${w.note}${w.uncertain ? " (scholars are unsure)" : ""}`)));
      if (c.cross_references.length) out.push(h2("Cross-references"), ...ul(c.cross_references.map((x) => `${x.ref}: ${x.why}`)));
      if (c.hard_question_notes.length) out.push(h2("Hard question"), ...ul(c.hard_question_notes));
      if (c.outline) {
        const o = c.outline;
        out.push(h2("Outline"), p(`Title options: ${o.title_options.join("; ")}`), p(`Big idea: ${o.big_idea}`));
        out.push(h3("Introduction"), p(o.intro.tension), p(o.intro.leader_story_prompt));
        o.movements.forEach((m, i) => {
          out.push(h3(`Movement ${i + 1} (${m.ref})`), p(m.claim), ...ul(m.explanation));
          if (m.illustration_candidates.length) out.push(p("Illustration candidates:"), ...ul(m.illustration_candidates));
          if (m.application) out.push(p(`Application: ${m.application}`));
        });
        out.push(h3("Gospel moment"), p(o.gospel_moment), h3("Conclusion"), p(o.conclusion.challenge));
      }
      out.push(h2("Service notes"), ...ul([`Reading: ${c.service_notes.reading}`, `Worship theme: ${c.service_notes.worship_theme}`, `Theme words: ${c.service_notes.theme_words.join(", ")}`, `Response: ${c.service_notes.response_moment}`]));
      break;
    }
    case "kids": {
      out.push(h1(`Kids: ${c.passage}`), p(`Big idea: ${c.big_idea_kids}`), p(`Memory verse: ${c.memory_verse_ref}`));
      if (c.church_words.length) out.push(h2("Church words"), ...ul(c.church_words.map((w) => `${w.word}: ${w.plain}`)));
      out.push(h2(`Opening activity: ${c.opening_activity.name}`), p(`Supplies: ${c.opening_activity.supplies.join(", ") || "none"}`), ...ul(c.opening_activity.steps), p(`Connection: ${c.opening_activity.connection}`));
      out.push(h2("Story"), ...ul(c.story_beats.map((b) => b.beat)));
      out.push(h2("Questions"), ...ul([c.questions.what_happened, c.questions.what_it_means, c.questions.this_week]));
      out.push(h2("Gospel moment"), p(c.gospel_moment), h2("Response"), p(`Prayer: ${c.response.prayer}`), p(`This week: ${c.response.this_week}`));
      out.push(h2("Take-home card"), ...ul([`Passage: ${c.take_home.passage}`, `Big idea: ${c.take_home.big_idea}`, `Dinner question: ${c.take_home.dinner_question}`, `Sunday's big idea: ${c.take_home.sermon_big_idea}`]));
      if (c.leader_notes.length) out.push(h2("Leader notes"), ...ul(c.leader_notes));
      break;
    }
    case "students": {
      out.push(h1(`Students: ${c.passage}`), p(`Big idea: ${c.big_idea_students}`), h2("Opening tension"), p(c.opening_tension));
      c.movements.forEach((m, i) => out.push(h2(`Movement ${i + 1} (${m.ref})`), ...ul([`Says: ${m.says}`, `Meant then: ${m.meant_then}`, `Means now: ${m.means_now}`])));
      out.push(h2("Hard question"), p(c.hard_question.question), p(c.hard_question.response), h2("Leader story"), p(c.leader_story_prompt));
      out.push(h2("Gospel moment"), p(c.gospel_moment), h2("Small group questions"), ...ul(c.group_questions), p(`Deeper question: ${c.deeper_question}`));
      out.push(h2("Weekly challenge"), p(c.weekly_challenge), h2("Text to parents"), p(c.parent_text));
      break;
    }
    case "groups": {
      out.push(h1(`Small groups: ${c.passage}`), h2("Recap"), p(c.recap), h2("Icebreaker"), p(c.icebreaker));
      out.push(h2("Observation"), ...ul(c.observation), h2("Background"), p(c.background_note), h2("Interpretation"), ...ul(c.interpretation), h2("Application"), ...ul(c.application));
      out.push(h2("Leader tip"), p(c.leader_tip), h2("Gospel moment"), p(c.gospel_moment), h2("Closing prayer prompt"), p(c.closing_prayer_prompt));
      break;
    }
  }
  if (c.flags.length) out.push(h2("Flags for the leader"), ...ul(c.flags));
  return out;
}

export function blocksToMarkdown(blocks: DocBlock[]): string {
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.type === "h1") lines.push(`# ${b.text}`, "");
    else if (b.type === "h2") lines.push("", `## ${b.text}`, "");
    else if (b.type === "h3") lines.push("", `### ${b.text}`, "");
    else if (b.type === "li") lines.push(`- ${b.text}`);
    else lines.push(b.text, "");
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

/** Doc name from section 10: `YYYY-MM-DD Passage Track`. */
export const docName = (date: string, passage: string, trackName: string) => `${date} ${passage} ${trackName}`;

/** Minimal, safe markdown to HTML for the preview (headings, bullets, bold, paragraphs). */
export function markdownToHtml(md: string): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s: string) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  const out: string[] = [];
  let inList = false;
  const closeList = () => {
    if (inList) out.push("</ul>");
    inList = false;
  };
  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      closeList();
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`);
    } else if ((m = line.match(/^[-*]\s+(.*)$/))) {
      if (!inList) out.push("<ul>");
      inList = true;
      out.push(`<li>${inline(m[1])}</li>`);
    } else if (/^---+$/.test(line)) {
      closeList();
      out.push("<hr/>");
    } else if (line.trim() === "") closeList();
    else {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return out.join("\n");
}
