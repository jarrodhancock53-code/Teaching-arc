/**
 * The Brief screen's "ready to lock" checklist. Each message from the brief standard (lib/checks/brief.ts)
 * belongs to exactly one group by its opening words. A message that matches none lands in "Something else",
 * so Lock can never stay disabled while the checklist shows nothing to fix.
 */
export const BRIEF_GROUPS: { label: string; test: RegExp }[] = [
  { label: "Passage", test: /^Passage/ },
  { label: "Big idea", test: /^Big idea/ },
  { label: "Movements", test: /^(Add 2|Movement)/ },
  { label: "Gospel moment", test: /^Gospel/ },
  { label: "Application", test: /^Application/ },
];

export const groupBriefProblems = (problems: string[]) => {
  const groups = BRIEF_GROUPS.map((g) => ({ label: g.label, problems: problems.filter((p) => g.test.test(p)) }));
  const other = problems.filter((p) => !BRIEF_GROUPS.some((g) => g.test.test(p)));
  return other.length ? [...groups, { label: "Something else", problems: other }] : groups;
};
