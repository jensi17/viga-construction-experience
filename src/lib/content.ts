/**
 * ALL COMPANY CONTENT IS DEMONSTRATION CONTENT.
 * Replace every value here with real VIGA Construction Group information.
 * No statistics, awards, clients or history are claimed anywhere on the site.
 */
export const BRAND = {
  name: "VIGA",
  sub: "CONSTRUCTION GROUP",
};

/** The four chapters of the scroll story. `scenes` are indices into SCENES (store.ts). */
export const CHAPTERS = [
  {
    id: "engineering",
    n: "01",
    title: "Engineering built to last",
    headline: ["ENGINEERING", "BUILT TO LAST."],
    support: "Structural solutions. Precision execution.",
    scenes: [0, 1],
  },
  {
    id: "logistics",
    n: "02",
    title: "Heavy logistics & lifting",
    headline: ["BUILT FOR THE", "HEAVY LIFTING."],
    support: "Moving materials. Handling complexity. Delivering precision.",
    scenes: [2, 3, 4],
  },
  {
    id: "landmark",
    n: "03",
    title: "From foundation to landmark",
    headline: ["FROM FOUNDATION", "TO LANDMARK."],
    support: "One continuous build, from empty plot to handover.",
    scenes: [5],
  },
  {
    id: "explore",
    n: "04",
    title: "Explore the structure",
    headline: ["EXPLORE", "THE STRUCTURE."],
    support: "Select a level to step inside.",
    scenes: [6, 7],
  },
] as const;

/** Persistent navigation. `target` = scroll target; `chapter` / `section` drive the active indicator. */
export const NAV = [
  { label: "Capabilities", target: "#scene-2", chapter: 1 },
  { label: "Projects", target: "#scene-6", chapter: 3 },
  { label: "Our Process", target: "#scene-5", chapter: 2 },
  { label: "About", target: "#about", section: "about" },
] as const;

/** The four capability labels (shown once, in chapter 02). */
export const CAPABILITIES = ["Steel Structures", "Concrete", "Civil Engineering", "Heavy Lifting"];

/** Demonstration timeline — illustrative, not a verified programme. */
export const MILESTONES = [
  { at: 0, label: "Foundation" },
  { at: 0.3, label: "Structural frame" },
  { at: 0.64, label: "Facade & envelope" },
  { at: 0.88, label: "Handover" },
];
export const STAGES = ["Empty plot", "Foundation", "Structural frame", "Building envelope", "Completed landmark"];

export const OWNER = { name: "Jenshi Ghori", email: "jrghori17@gmail.com" };
/** Opens a Gmail compose window addressed to the owner. */
export const GMAIL = "https://mail.google.com/mail/?view=cm&fs=1&to=jrghori17%40gmail.com";
export const MAILTO = "mailto:jrghori17@gmail.com";
export const gmailDraft = (subject: string, body: string) => `${GMAIL}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export const CONTACT = {
  heading: "HAVE A PROJECT IN MIND?",
  support: "Let's discuss your next construction challenge.",
};

export const ABOUT = {
  heading: "Engineers who plan the lift. Crews who set the steel.",
  body: "VIGA Construction Group is an independent creative concept — a fictional company used to explore immersive, scroll-driven 3D storytelling for the construction industry.",
};
