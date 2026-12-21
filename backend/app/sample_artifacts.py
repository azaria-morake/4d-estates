from typing import Any

SAMPLE_ARTIFACTS: list[dict[str, Any]] = [
    {
        "id": "oakdale-jhb",
        "location": "Oakdale, Johannesburg",
        "price": "R2,400,000",
        "beds": 2,
        "baths": 2,
        "areaSqm": 112,
        "tags": "South-facing bathroom · Walk to bakery",
        "primaryImage": "/images/property-oakdale.jpg",
        "primaryImageAlt": "Modern two-bedroom home in Oakdale, Johannesburg at twilight",
        "roomImage": "/images/property-oakdale-bath.jpg",
        "roomLabel": "South-facing bath",
        "roomAlt": "Sunlit south-facing travertine bathroom in Oakdale home",
        "nearby": [
            {"label": "Artisan Bakery & Café", "distance": "3 min walk", "kind": "cafe"},
            {"label": "Greenbelt Park & Trail", "distance": "5 min walk", "kind": "park"},
            {"label": "Quiet Cul-de-sac Rating", "distance": "94 / 100", "kind": "quiet"},
        ],
        "summary": (
            "Modern two-bedroom architectural home in a quiet cul-de-sac in Oakdale, Johannesburg. "
            "Features crisp white plaster walls, dark steel frames, double-height glowing glass, and "
            "a signature sunlit south-facing travertine bathroom with a freestanding soaking tub. "
            "3-minute walk to an artisan bakery and 5 minutes to a greenbelt park."
        ),
        "keywords": [
            "oakdale", "johannesburg", "joburg", "bakery", "quiet", "cul-de-sac",
            "south-facing", "south facing", "bathroom", "bath", "tub", "travertine",
            "two-bedroom", "2 bed", "2-bed", "modern", "park", "starter",
        ],
    },
    {
        "id": "parkhurst-jhb",
        "location": "Parkhurst, Johannesburg",
        "price": "R2,650,000",
        "beds": 2,
        "baths": 2,
        "areaSqm": 128,
        "tags": "Sunlit courtyard · 4 min to artisan bakery",
        "primaryImage": "/images/property-parkhurst.jpg",
        "primaryImageAlt": "Modern renovated courtyard home in Parkhurst, Johannesburg",
        "roomImage": "/images/dim-space.jpg",
        "roomLabel": "Sunlit lounge",
        "roomAlt": "Minimalist sunlit living room in Parkhurst home",
        "nearby": [
            {"label": "4th Avenue Cafés & Bakery", "distance": "4 min walk", "kind": "cafe"},
            {"label": "Verity Park", "distance": "6 min walk", "kind": "park"},
            {"label": "Tree-lined Side Street", "distance": "90 / 100", "kind": "quiet"},
        ],
        "summary": (
            "Renovated two-bedroom courtyard residence on a leafy Parkhurst side street in Johannesburg. "
            "Warm earth-toned plaster walls, black steel Crittall doors opening onto a sunlit stone "
            "courtyard with olive trees, a bright minimalist living room, and a quiet study nook. "
            "4-minute walk to 4th Avenue cafés and artisan bakeries."
        ),
        "keywords": [
            "parkhurst", "johannesburg", "joburg", "courtyard", "olive", "crittall",
            "sunlit", "sunny", "warm", "lounge", "living", "cafe", "bakery", "4th ave",
            "study", "quiet", "tree-lined", "renovated", "2 bed", "2-bed",
        ],
    },
    {
        "id": "sandton-loft",
        "location": "Morningside, Sandton",
        "price": "R3,850,000",
        "beds": 3,
        "baths": 2,
        "areaSqm": 184,
        "tags": "Home office · Solar backup · 24/7 security",
        "primaryImage": "/images/hero-house.jpg",
        "primaryImageAlt": "Contemporary concrete and timber three-bedroom home in Morningside, Sandton",
        "roomImage": "/images/dim-space.jpg",
        "roomLabel": "Travertine lounge",
        "roomAlt": "Calm sunlit travertine lounge inside Sandton residence",
        "nearby": [
            {"label": "Sandton CBD & Gautrain", "distance": "6 min drive", "kind": "transit"},
            {"label": "Morningside Coffee Bar", "distance": "4 min drive", "kind": "cafe"},
            {"label": "Gated Estate Calm Score", "distance": "92 / 100", "kind": "quiet"},
        ],
        "summary": (
            "Contemporary three-bedroom concrete and warm timber residence in secure Morningside, Sandton. "
            "Designed for executive hybrid work with a dedicated enclosed home office, backup solar and "
            "inverter system, calm travertine living space, floor-to-ceiling glazing, and 24/7 gated security. "
            "6 minutes to Sandton CBD and Gautrain."
        ),
        "keywords": [
            "sandton", "morningside", "office", "work from home", "wfh", "solar",
            "inverter", "backup", "security", "gated", "3 bed", "3-bed", "three-bedroom",
            "timber", "concrete", "gautrain", "executive", "cbd", "modern", "lounge",
        ],
    },
    {
        "id": "seapoint-ct",
        "location": "Sea Point, Cape Town",
        "price": "R4,950,000",
        "beds": 2,
        "baths": 2,
        "areaSqm": 136,
        "tags": "Mountain views · Golden-hour light",
        "primaryImage": "/images/seekers-interior.jpg",
        "primaryImageAlt": "Sunlit Sea Point apartment in Cape Town overlooking mountains and skyline",
        "roomImage": "/images/property-oakdale-bath.jpg",
        "roomLabel": "Stone spa bath",
        "roomAlt": "Minimalist stone soaking bathroom in Cape Town home",
        "nearby": [
            {"label": "Sea Point Promenade", "distance": "5 min walk", "kind": "park"},
            {"label": "Artisan Roastery & Bakery", "distance": "3 min walk", "kind": "cafe"},
            {"label": "Golden-Hour Light Index", "distance": "97 / 100", "kind": "quiet"},
        ],
        "summary": (
            "Light-filled two-bedroom Atlantic Seaboard home in Sea Point / Fresnaye, Cape Town. "
            "Features dramatic floor-to-ceiling black-framed windows overlooking mountains and city skyline, "
            "abundant golden-hour natural light ideal for indoor plants, minimalist stone spa bathroom, "
            "and a 5-minute walk to the Sea Point Promenade and coffee roasteries."
        ),
        "keywords": [
            "cape town", "sea point", "seapoint", "fresnaye", "atlantic", "mountain",
            "views", "view", "sunset", "golden", "light", "bright", "plants", "promenade",
            "coffee", "roastery", "spa", "bath", "coastal", "ocean", "2 bed", "2-bed",
        ],
    },
    {
        "id": "waterkloof-pta",
        "location": "Waterkloof Ridge, Pretoria East",
        "price": "R3,200,000",
        "beds": 3,
        "baths": 2,
        "areaSqm": 210,
        "tags": "Pool terrace · Elevated ridge · Family space",
        "primaryImage": "/images/hero-house-mobile.jpg",
        "primaryImageAlt": "Minimalist travertine home with reflection pool terrace in Waterkloof Ridge, Pretoria East",
        "roomImage": "/images/dim-space.jpg",
        "roomLabel": "Open living room",
        "roomAlt": "Warm open-plan minimalist living room in Pretoria East home",
        "nearby": [
            {"label": "Hazelwood Village Cafés", "distance": "5 min drive", "kind": "cafe"},
            {"label": "Klapperkop Nature Reserve", "distance": "7 min drive", "kind": "park"},
            {"label": "Elevated Ridge Privacy", "distance": "95 / 100", "kind": "quiet"},
        ],
        "summary": (
            "Serene three-bedroom minimalist family home on an elevated ridge in Waterkloof Ridge, Pretoria East. "
            "Highlights include pale travertine stonework, vertical timber privacy louvers, a calm shallow "
            "reflection pool terrace, generous 210 sqm open-plan living area, and quick access to top schools, "
            "Hazelwood cafés, and Klapperkop Nature Reserve."
        ),
        "keywords": [
            "pretoria", "waterkloof", "hazelwood", "pool", "terrace", "family", "kids",
            "schools", "garden", "spacious", "large", "ridge", "privacy", "louvers",
            "travertine", "3 bed", "3-bed", "three-bedroom", "nature", "reserve", "quiet",
        ],
    },
]

ARTIFACT_MAP: dict[str, dict[str, Any]] = {
    item["id"]: item for item in SAMPLE_ARTIFACTS
}
