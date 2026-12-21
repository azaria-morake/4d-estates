export interface FeaturedAgent {
  id: string;
  name: string;
  area: string;
  specialty: string;
  avatar: string;
}

export const FEATURED_AGENTS: FeaturedAgent[] = [
  {
    id: "thabo-mokoena",
    name: "Thabo Mokoena",
    area: "Sandton & Parkhurst",
    specialty: "Architectural Homes",
    avatar: "/images/agents/agent-thabo.jpg",
  },
  {
    id: "naledi-dlamini",
    name: "Naledi Dlamini",
    area: "Oakdale & Rosebank",
    specialty: "First-Time Buyers",
    avatar: "/images/agents/agent-naledi.jpg",
  },
  {
    id: "claire-botha",
    name: "Claire Botha",
    area: "Sea Point & Fresnaye",
    specialty: "Atlantic Seaboard",
    avatar: "/images/agents/agent-claire.jpg",
  },
  {
    id: "kagiso-sithole",
    name: "Kagiso Sithole",
    area: "Waterkloof & Hazelwood",
    specialty: "Family Estates",
    avatar: "/images/agents/agent-kagiso.jpg",
  },
  {
    id: "priya-naidoo",
    name: "Priya Naidoo",
    area: "Umhlanga & Ballito",
    specialty: "Coastal Residences",
    avatar: "/images/agents/agent-priya.jpg",
  },
];
