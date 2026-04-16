/**
 * Default lenses shipped with the extension.
 * Each lens is a free-text description the LLM interprets.
 */
export const DEFAULT_LENSES = [
  {
    id: 'default-friend-nonprofit',
    name: "My Friend's Nonprofit",
    description: "Find people who might support or donate to a nonprofit focused on AI for human good. Look for signals of interest in responsible AI, AI ethics, effective altruism, tech-for-good, philanthropy, or nonprofit leadership. People in the Bay Area are especially relevant.",
    active: true,
    createdAt: Date.now(),
  },
  {
    id: 'default-multpod-fundraise',
    name: 'Multpod Fundraising',
    description: "Find potential investors for Multpod, an AI startup focused on event management based in Palo Alto. Look for angel investors, VCs, people who invest in SaaS/AI, or people who've expressed interest in event tech or AI tools.",
    active: true,
    createdAt: Date.now(),
  },
  {
    id: 'default-multpod-design',
    name: 'Multpod Design Partners',
    description: "Find potential design partners for an AI event management platform. Look for event organizers, people who run conferences/meetups, event companies, or anyone who frequently posts about organizing events.",
    active: true,
    createdAt: Date.now(),
  },
];
