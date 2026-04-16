/**
 * Default lenses shipped with the extension.
 * Each lens is a free-text description the LLM interprets.
 */
export const DEFAULT_LENSES = [
  {
    id: 'default-jamie-campaign',
    name: "Jamie's Congressional Campaign",
    description: "Find people who live in or are connected to Berkeley, Oakland, or the East Bay who might support a progressive congressional campaign. Look for signals of political engagement, community involvement, or progressive values. The max donation is $3,500.",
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
