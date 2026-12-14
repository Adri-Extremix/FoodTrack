import {
  CANONICAL_ASSIGNABLE_SLUGS,
  type CanonicalCategorySlug,
} from "./taxonomy";
import { normalizeText } from "./units";

interface CategoryRule {
  targetSlug: CanonicalCategorySlug;
  keywords: string[];
}

interface CompiledCategoryRule {
  targetSlug: CanonicalCategorySlug;
  patterns: RegExp[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compileKeywordPattern(keyword: string): RegExp {
  const normalized = normalizeText(keyword);
  return new RegExp(
    `(?:^|[^a-z0-9])${escapeRegExp(normalized)}(?:e?s)?(?:$|[^a-z0-9])`,
  );
}

const CATEGORY_RULES: CategoryRule[] = [
  // 1. Pets first so pet food never leaks into meat/fish/frozen categories
  {
    targetSlug: "gato-y-mascotas",
    keywords: [
      "para gato",
      "para gatos",
      "arena aglomerante",
      "arena absorbente",
    ],
  },
  {
    targetSlug: "perro",
    keywords: ["para perro", "para perros"],
  },
  {
    targetSlug: "gato-y-mascotas",
    keywords: ["bocaditos en gelatina", "bocaditos en salsa"],
  },

  // 2. Household & personal care before food so scents/ingredients don't misclassify
  {
    targetSlug: "papel-y-menaje",
    keywords: [
      "copa de",
      "plato con",
      "plato rojo",
      "bandeja con",
      "bandeja roja",
      "vaso con",
      "servilleta",
      "papel higienico",
      "papel de cocina",
    ],
  },
  {
    targetSlug: "higiene-y-cuidado",
    keywords: [
      "perfume",
      "colonia",
      "agua micelar",
      "limpieza facial",
      "mascarilla facial",
      "cosmetica facial",
      "anti-arrugas",
      "crema multi-lift",
      "mousse limpiadora",
      "gel de bano",
      "gel de ducha",
      "jabon de manos",
      "champu",
      "acondicionador",
      "desodorante",
      "pasta de dientes",
      "dentifrico",
      "colutorio",
    ],
  },
  {
    targetSlug: "ropa-y-vajilla",
    keywords: ["detergente", "suavizante", "perfumador", "para ropa", "lavavajillas"],
  },
  {
    targetSlug: "limpieza-hogar",
    keywords: ["lejia", "amoniaco", "limpiahogar", "friegasuelos", "ambientador"],
  },

  // 3. Specific snacks, sweets, desserts, bakery & jams before broad ingredients (fruit/milk/butter)
  {
    targetSlug: "patatas-fritas-y-snacks",
    keywords: ["patatas fritas", "chips", "nachos"],
  },
  {
    targetSlug: "turrones-y-navidad",
    keywords: ["turron", "polvoron", "mantecado", "marron glace"],
  },
  {
    targetSlug: "bolleria-y-reposteria",
    keywords: [
      "tarta",
      "souffle",
      "tronco de navidad",
      "tiramisu",
      "brownie",
      "panettone",
      "baklava",
      "croissant",
      "magdalena",
      "bizcocho",
      "roscon",
    ],
  },
  {
    targetSlug: "cereales-y-galletas",
    keywords: ["galleta", "barquillo", "cereal", "muesli"],
  },
  {
    targetSlug: "helados",
    keywords: ["helado"],
  },
  {
    targetSlug: "yogures-y-postres",
    keywords: ["natillas", "flan", "cuajada"],
  },
  {
    targetSlug: "mermelada-miel-y-azucar",
    keywords: ["mermelada", "confitura", "miel", "azucar", "edulcorante"],
  },
  {
    targetSlug: "golosinas-y-caramelos",
    keywords: ["caramelo", "nubes", "gominola", "regaliz"],
  },
  {
    targetSlug: "chocolate",
    keywords: [
      "chocolate",
      "chocolatina",
      "bombon",
      "trufas de chocolate",
      "trufa de chocolate",
      "cacao",
      "ferrero",
      "snickers",
      "mars",
    ],
  },

  // 4. Beverages before produce/ingredients
  {
    targetSlug: "cerveza",
    keywords: [
      "cerveza sin alcohol",
      "cerveza 0,0",
      "cerveza 0.0",
      "cerveza",
      "estrella galicia",
      "mahou",
      "san miguel",
      "heineken",
      "alhambra",
      "amstel",
      "cruzcampo",
      "argus",
      "radler",
      "shandy",
      "cerveza ipa",
    ],
  },
  {
    targetSlug: "vino-y-espumosos",
    keywords: [
      "vino rosado",
      "vino blanco",
      "verdejo",
      "albariño",
      "albarino",
      "prosecco",
      "spumante",
      "lambrusco",
      "espumoso",
      "cava",
      "sidra",
      "vino",
      "rioja",
      "ribera del duero",
    ],
  },
  {
    targetSlug: "zumos",
    keywords: ["zumo", "nectar"],
  },
  {
    targetSlug: "refrescos",
    keywords: ["coca-cola", "coca cola", "pepsi", "fanta", "refresco", "tonica", "aquarius", "nestea"],
  },
  {
    targetSlug: "agua",
    keywords: ["agua mineral", "agua con gas"],
  },
  {
    targetSlug: "cafe-cacao-e-infusiones",
    keywords: ["cafe", "espresso", "descafeinado", "capsulas", "infusion"],
  },

  // 5. Processed tomato, sauces & oil before fresh produce
  {
    targetSlug: "salsas-y-tomate",
    keywords: [
      "tomate frito",
      "salsa de tomate",
      "tomate triturado",
      "tomate pelado",
      "tomate entero pelado",
      "tomate troceado",
      "tomate concentrado",
      "tomate doble concentrado",
      "tomate tamizado",
      "tomate seco",
      "salsa",
      "mayonesa",
      "mayo",
      "ketchup",
      "mostaza",
    ],
  },
  {
    targetSlug: "aceite-vinagre-y-sal",
    keywords: [
      "aceite de oliva",
      "aceite oliva",
      "aceite virgen",
      "aceite primera cosecha",
      "aove",
      "aceite de girasol",
      "aceite girasol",
      "vinagre",
      "sal fina",
      "sal marina",
    ],
  },

  // 6. Prepared dishes, charcuterie & cheeses before raw meats / dairy
  {
    targetSlug: "platos-preparados",
    keywords: ["lasana", "canelones", "tortilla de patata", "plato preparado"],
  },
  {
    targetSlug: "pizzas",
    keywords: ["pizza"],
  },
  {
    targetSlug: "hamburguesas-y-elaborados",
    keywords: ["milanesa", "san jacobo", "nuggets", "empanado", "rebozado", "hamburguesa", "carne picada"],
  },
  {
    targetSlug: "pate-y-untables",
    keywords: ["pate", "foie gras", "sobrasada"],
  },
  {
    targetSlug: "jamon-cocido-y-fiambres",
    keywords: [
      "jamon cocido",
      "jamon duroc cocido",
      "jamon york",
      "pechuga cocida",
      "pechuga de pavo",
      "mortadela",
      "chopped",
    ],
  },
  {
    targetSlug: "bacon-y-salchichas",
    keywords: ["panceta", "bacon", "beicon", "salchicha", "frankfurt"],
  },
  {
    targetSlug: "jamon-y-embutido-curado",
    keywords: [
      "lomo de cebo",
      "lomo embuchado",
      "lomo iberico",
      "jamon de cebo",
      "jamon serrano",
      "jamon iberico",
      "paleta de cebo",
      "paleta iberica",
      "cecina",
      "fuet",
      "chorizo",
      "salchichon",
    ],
  },
  {
    targetSlug: "quesos",
    keywords: [
      "queso",
      "mozzarella",
      "parmesano",
      "grana padano",
      "camembert",
      "gouda",
      "cheddar",
      "burrata",
      "brie",
      "manchego",
      "roquefort",
      "emmental",
      "mascarpone",
      "provolone",
    ],
  },

  // 7. Raw meat & seafood
  {
    targetSlug: "pollo-y-aves",
    keywords: ["pollo", "pavo", "pechuga", "muslo", "contramuslo", "alitas", "codorniz", "codornices"],
  },
  {
    targetSlug: "cerdo",
    keywords: ["cerdo", "cochinillo", "paleta entera", "carrillera", "costilla", "lomo", "solomillo"],
  },
  {
    targetSlug: "vacuno-y-otras-carnes",
    keywords: ["ternera", "vacuno", "entrecot", "cordero", "conejo"],
  },
  {
    targetSlug: "marisco",
    keywords: [
      "gambon",
      "langostino",
      "gamba",
      "calamar",
      "mejillon",
      "sepia",
      "pulpo",
      "cigala",
      "vieira",
      "almeja",
      "berberecho",
      "percebe",
      "necora",
      "centollo",
      "bogavante",
      "navaja",
    ],
  },
  {
    targetSlug: "pescado",
    keywords: ["salmon", "merluza", "dorada", "lubina", "bacalao", "atun", "abadejo", "rape", "rodaballo", "trucha", "sardina", "boqueron"],
  },

  // 8. Nuts, olives, pantry & bread
  {
    targetSlug: "frutos-secos",
    keywords: [
      "frutos secos",
      "almendra",
      "nuez",
      "nueces",
      "pistacho",
      "cacahuete",
      "avellana",
      "anacardo",
      "higos secos",
      "pasas",
      "datil",
    ],
  },
  {
    targetSlug: "aceitunas-y-encurtidos",
    keywords: ["aceituna", "pepinillo", "encurtido"],
  },
  {
    targetSlug: "pasta-y-fideos",
    keywords: [
      "pasta",
      "espagueti",
      "macarron",
      "tallarin",
      "fideo",
      "tortellini",
      "ravioli",
      "helices",
      "fusilli",
      "penne",
      "tagliatelle",
      "gnocchi",
      "noquis",
      "rigatoni",
      "farfalle",
    ],
  },
  {
    targetSlug: "arroz",
    keywords: ["arroz"],
  },
  {
    targetSlug: "legumbres",
    keywords: ["lenteja", "garbanzo", "alubia", "judia"],
  },
  {
    targetSlug: "pan",
    keywords: ["pan de molde", "pan", "baguette", "barra de pan"],
  },

  // 9. Dairy & eggs
  {
    targetSlug: "leche-y-bebidas-vegetales",
    keywords: ["leche", "bebida de avena", "bebida de soja", "bebida de almendra"],
  },
  {
    targetSlug: "mantequilla-y-nata",
    keywords: [
      "mantequilla",
      "margarina",
      "nata para",
      "nata liquida",
      "nata montada",
      "nata fresca",
    ],
  },
  {
    targetSlug: "yogures-y-postres",
    keywords: ["yogur", "kefir"],
  },
  {
    targetSlug: "huevos",
    keywords: ["huevo", "huevos"],
  },

  // 10. Fresh produce
  {
    targetSlug: "verdura",
    keywords: ["tomate ensalada", "tomate de ensalada"],
  },
  {
    targetSlug: "ensaladas-preparadas",
    keywords: [
      "ensalada",
      "lechuga",
      "canonigos",
      "rucula",
      "escarola",
      "brotes tiernos",
    ],
  },
  {
    targetSlug: "verdura",
    keywords: [
      "tomate",
      "cebolla",
      "patata",
      "zanahoria",
      "pimiento",
      "calabacin",
      "pepino",
      "brocoli",
      "espinaca",
      "champinon",
      "alcachofa",
      "col blanca",
      "shiitake",
      "ajo",
    ],
  },
  {
    targetSlug: "fruta",
    keywords: [
      "manzana",
      "platano",
      "naranja",
      "mandarina",
      "fresa",
      "arandano",
      "aguacate",
      "uva",
      "pera",
      "melon",
      "sandia",
      "kiwi",
      "limon",
      "mango",
      "cereza",
    ],
  },

  // 11. Generic frozen fallback
  {
    targetSlug: "congelados",
    keywords: ["congelado", "croqueta"],
  },
];

const COMPILED_RULES: CompiledCategoryRule[] = CATEGORY_RULES.map((rule) => ({
  targetSlug: rule.targetSlug,
  patterns: rule.keywords.map(compileKeywordPattern),
}));

const LEAF_HINT_MAP: Readonly<Record<string, CanonicalCategorySlug>> = {
  verduras: "verdura",
  hortalizas: "verdura",
  fruta: "fruta",
  frutas: "fruta",
  cerveza: "cerveza",
  cervezas: "cerveza",
  quesos: "quesos",
  leche: "leche-y-bebidas-vegetales",
};

function matchRulesInText(
  normalizedText: string,
  availableCategorySlugs: ReadonlySet<string>,
): CanonicalCategorySlug | null {
  if (!normalizedText) {
    return null;
  }

  for (const rule of COMPILED_RULES) {
    const matchedKeyword = rule.patterns.some((pattern) =>
      pattern.test(normalizedText),
    );
    if (!matchedKeyword) {
      continue;
    }

    if (availableCategorySlugs.has(rule.targetSlug)) {
      return rule.targetSlug;
    }
  }

  return null;
}

export function classifyProductByRules(
  input: { name: string; hint?: string | null },
  availableCategorySlugs: ReadonlySet<string> = CANONICAL_ASSIGNABLE_SLUGS,
): CanonicalCategorySlug {
  const leafSegment = input.hint
    ? normalizeText(input.hint.split("/").pop() ?? "")
    : "";

  if (leafSegment) {
    const mappedLeaf = LEAF_HINT_MAP[leafSegment];
    if (mappedLeaf && availableCategorySlugs.has(mappedLeaf)) {
      return mappedLeaf;
    }
  }

  // Match product name first so broad provider hints (e.g. "Vinos y cervezas", "Congelados")
  // do not override a more specific product title.
  const matchedByName = matchRulesInText(
    normalizeText(input.name),
    availableCategorySlugs,
  );
  if (matchedByName) {
    return matchedByName;
  }

  // Try the most specific hint segment before falling back to the full hint path
  if (leafSegment) {
    const matchedByLeaf = matchRulesInText(leafSegment, availableCategorySlugs);
    if (matchedByLeaf) {
      return matchedByLeaf;
    }
  }

  if (input.hint) {
    const matchedByHint = matchRulesInText(
      normalizeText(input.hint),
      availableCategorySlugs,
    );
    if (matchedByHint) {
      return matchedByHint;
    }
  }

  return "otros";
}
