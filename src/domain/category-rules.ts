import { normalizeText } from "./units";

interface CategoryRule {
  targetSlugCandidates: string[];
  keywords: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    targetSlugCandidates: ["gato", "mascotas"],
    keywords: [
      "para gato",
      "para gatos",
      "arena aglomerante",
      "arena absorbente",
    ],
  },
  {
    targetSlugCandidates: ["perro", "mascotas"],
    keywords: ["para perro", "para perros"],
  },
  {
    targetSlugCandidates: ["mascotas"],
    keywords: ["bocaditos en gelatina", "bocaditos en salsa"],
  },
  {
    targetSlugCandidates: ["menaje-y-conservacion-de-alimentos", "limpieza-y-hogar"],
    keywords: [
      "copa de",
      "plato con",
      "plato rojo",
      "bandeja con",
      "bandeja roja",
      "vaso con",
      "servilleta",
    ],
  },
  {
    targetSlugCandidates: ["cerveza-sin-alcohol", "cerveza"],
    keywords: ["cerveza sin alcohol", "cerveza 0,0", "cerveza 0.0"],
  },
  {
    targetSlugCandidates: ["cerveza"],
    keywords: [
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
    targetSlugCandidates: ["vino-rosado", "bodega"],
    keywords: ["vino rosado"],
  },
  {
    targetSlugCandidates: ["vino-blanco", "bodega"],
    keywords: ["vino blanco", "verdejo", "albariño", "albarino"],
  },
  {
    targetSlugCandidates: ["vino-lambrusco-y-espumoso", "sidra-y-cava", "bodega"],
    keywords: ["prosecco", "spumante", "lambrusco", "espumoso"],
  },
  {
    targetSlugCandidates: ["sidra-y-cava", "bodega"],
    keywords: ["cava", "sidra"],
  },
  {
    targetSlugCandidates: ["vino-tinto", "vino-blanco", "bodega"],
    keywords: ["vino", "rioja", "ribera del duero"],
  },
  {
    targetSlugCandidates: ["lechuga-y-ensalada-preparada", "verdura"],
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
    targetSlugCandidates: ["verdura"],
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
      "ajo ",
    ],
  },
  {
    targetSlugCandidates: ["fruta"],
    keywords: [
      "manzana",
      "platano",
      "naranja",
      "mandarina",
      "fresa",
      "arandano",
      "aguacate",
      "uva",
      "pera ",
      "melon",
      "sandia",
      "kiwi",
      "limon",
      "mango",
    ],
  },
  {
    targetSlugCandidates: ["aceite-vinagre-y-sal"],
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
  {
    targetSlugCandidates: [
      "otras-salsas",
      "mayonesa-ketchup-y-mostaza",
      "aceite-especias-y-salsas",
    ],
    keywords: ["salsa ", "mayonesa", "mayo ", "ketchup", "mostaza"],
  },
  {
    targetSlugCandidates: ["leche-y-bebidas-vegetales", "huevos-leche-y-mantequilla"],
    keywords: ["leche", "bebida de avena", "bebida de soja", "bebida de almendra"],
  },
  {
    targetSlugCandidates: ["mantequilla-y-margarina", "huevos-leche-y-mantequilla"],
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
    targetSlugCandidates: ["huevos"],
    keywords: ["huevo", "huevos"],
  },
  {
    targetSlugCandidates: ["flan-y-natillas", "yogures-y-postres", "postres-y-yogures"],
    keywords: ["natillas", "flan", "cuajada"],
  },
  {
    targetSlugCandidates: [
      "yogures-naturales-y-sabores",
      "yogures-y-postres",
      "postres-y-yogures",
    ],
    keywords: ["yogur", "kefir"],
  },
  {
    targetSlugCandidates: ["turrones", "azucar-caramelos-y-chocolate"],
    keywords: ["turron"],
  },
  {
    targetSlugCandidates: [
      "platos-preparados-calientes",
      "pizzas-y-platos-preparados",
    ],
    keywords: ["lasana", "canelones", "tortilla de patata", "plato preparado"],
  },
  {
    targetSlugCandidates: ["empanados-y-elaborados", "aves-y-pollo", "carne"],
    keywords: ["milanesa", "san jacobo", "nuggets", "empanado", "rebozado"],
  },
  {
    targetSlugCandidates: ["pate-y-sobrasada", "charcuteria-y-quesos"],
    keywords: ["pate", "foie gras", "sobrasada"],
  },
  {
    targetSlugCandidates: [
      "queso",
      "queso-curado-semicurado-y-tierno",
      "queso-untable-fresco-y-especialidades",
    ],
    keywords: ["queso", "mozzarella", "parmesano", "gouda", "cheddar", "burrata", "brie", "manchego"],
  },
  {
    targetSlugCandidates: ["aves-y-pollo", "carne"],
    keywords: ["pollo", "pavo", "pechuga", "muslo", "contramuslo", "alitas", "codorniz", "codornices"],
  },
  {
    targetSlugCandidates: ["cerdo", "vacuno", "carne"],
    keywords: ["cerdo", "lomo", "solomillo", "ternera", "vacuno", "entrecot", "hamburguesa", "carne picada"],
  },
  {
    targetSlugCandidates: ["embutido-curado", "jamon-serrano", "aves-y-jamon-cocido", "charcuteria-y-quesos"],
    keywords: ["jamon", "paleta", "cecina", "fuet", "chorizo", "salchichon", "lomo embuchado", "mortadela", "bacon", "beicon"],
  },
  {
    targetSlugCandidates: ["marisco-32", "marisco", "marisco-y-pescado"],
    keywords: ["gambon", "langostino", "gamba", "calamar", "mejillon", "sepia", "pulpo", "cigala", "vieira", "almeja", "berberecho"],
  },
  {
    targetSlugCandidates: ["pescado-fresco", "pescado", "marisco-y-pescado"],
    keywords: ["salmon", "merluza", "dorada", "lubina", "bacalao", "atun", "abadejo", "rape", "rodaballo", "trucha", "sardina", "boqueron"],
  },
  {
    targetSlugCandidates: ["pasta-y-fideos", "arroz-legumbres-y-pasta"],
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
    targetSlugCandidates: ["arroz"],
    keywords: ["arroz"],
  },
  {
    targetSlugCandidates: ["legumbres"],
    keywords: ["lenteja", "garbanzo", "alubia", "judia"],
  },
  {
    targetSlugCandidates: ["pan-de-molde-y-otras-especialidades", "pan-de-horno", "panaderia-y-pasteleria"],
    keywords: ["pan ", "baguette", "barra", "pan de molde", "croissant", "magdalena", "bizcocho", "barquillo"],
  },
  {
    targetSlugCandidates: [
      "cafe-molido-y-en-grano",
      "cafe-capsula-y-monodosis",
      "cafe-capsulas-y-monodosis",
      "cacao-cafe-e-infusiones",
    ],
    keywords: ["cafe", "espresso", "descafeinado", "capsulas"],
  },
  {
    targetSlugCandidates: ["galletas", "cereales", "cereales-y-galletas"],
    keywords: ["galleta", "cereal", "avena", "muesli"],
  },
  {
    targetSlugCandidates: ["chocolate"],
    keywords: ["chocolate", "bombon", "cacao"],
  },
  {
    targetSlugCandidates: ["golosinas", "chicles-y-caramelos", "azucar-caramelos-y-chocolate"],
    keywords: ["caramelo", "nubes ", "gominola", "regaliz"],
  },
  {
    targetSlugCandidates: ["refresco-de-cola", "refresco-de-naranja-y-de-limon", "agua-y-refrescos"],
    keywords: ["coca-cola", "coca cola", "pepsi", "fanta", "refresco", "tonica", "aquarius", "nestea"],
  },
  {
    targetSlugCandidates: ["agua"],
    keywords: ["agua mineral", "agua con gas"],
  },
  {
    targetSlugCandidates: ["aceitunas-y-encurtidos", "aperitivos"],
    keywords: ["aceituna", "pepinillo", "encurtido"],
  },
  {
    targetSlugCandidates: ["frutos-secos-y-fruta-desecada", "aperitivos"],
    keywords: ["almendra", "nueces", "pistacho", "cacahuete", "higos secos", "pasas", "datiles"],
  },
  {
    targetSlugCandidates: ["patatas-fritas-y-snacks", "aperitivos"],
    keywords: ["patatas fritas", "chips", "nachos"],
  },
  {
    targetSlugCandidates: ["pizzas-138", "pizzas"],
    keywords: ["pizza"],
  },
  {
    targetSlugCandidates: ["helados", "congelados"],
    keywords: ["helado"],
  },
  {
    targetSlugCandidates: ["congelados"],
    keywords: ["congelado", "croqueta"],
  },
  {
    targetSlugCandidates: ["perfume-y-colonia", "cuidado-facial-y-corporal"],
    keywords: ["perfume", "colonia"],
  },
  {
    targetSlugCandidates: ["cuidado-e-higiene-facial", "cuidado-facial-y-corporal"],
    keywords: [
      "agua micelar",
      "limpieza facial",
      "mascarilla facial",
      "cosmetica facial",
      "anti-arrugas",
      "crema multi-lift",
      "mousse limpiadora",
    ],
  },
  {
    targetSlugCandidates: ["gel-y-jabon-de-manos", "cuidado-facial-y-corporal"],
    keywords: ["gel de bano", "gel de ducha", "jabon de manos"],
  },
  {
    targetSlugCandidates: ["champu", "cuidado-del-cabello"],
    keywords: ["champu", "acondicionador"],
  },
  {
    targetSlugCandidates: ["desodorante", "cuidado-facial-y-corporal"],
    keywords: ["desodorante"],
  },
  {
    targetSlugCandidates: ["higiene-bucal", "cuidado-facial-y-corporal"],
    keywords: ["pasta de dientes", "dentifrico", "colutorio"],
  },
  {
    targetSlugCandidates: ["detergente-y-suavizante-ropa", "limpieza-y-hogar"],
    keywords: ["detergente", "suavizante", "perfumador", "para ropa"],
  },
  {
    targetSlugCandidates: ["papel-higienico-y-celulosa", "limpieza-y-hogar"],
    keywords: ["papel higienico", "papel de cocina"],
  },
  {
    targetSlugCandidates: ["limpieza-vajilla", "limpieza-y-hogar"],
    keywords: ["lavavajillas"],
  },
  {
    targetSlugCandidates: ["lejia-y-liquidos-fuertes", "limpieza-y-hogar"],
    keywords: ["lejia", "amoniaco"],
  },
];

const LEAF_HINT_MAP: Record<string, string[]> = {
  verduras: ["verdura"],
  hortalizas: ["verdura"],
  fruta: ["fruta"],
  frutas: ["fruta"],
  cerveza: ["cerveza"],
  cervezas: ["cerveza"],
  quesos: ["queso", "queso-curado-semicurado-y-tierno"],
  leche: ["leche-y-bebidas-vegetales"],
};

function matchRulesInText(
  normalizedText: string,
  availableCategorySlugs: Set<string>,
): string | null {
  if (!normalizedText) {
    return null;
  }

  for (const rule of CATEGORY_RULES) {
    const matchedKeyword = rule.keywords.some((kw) =>
      normalizedText.includes(normalizeText(kw)),
    );
    if (!matchedKeyword) {
      continue;
    }

    const existingSlug = rule.targetSlugCandidates.find((slug) =>
      availableCategorySlugs.has(slug),
    );
    if (existingSlug) {
      return existingSlug;
    }
  }

  return null;
}

export function classifyProductByRules(
  input: { name: string; hint?: string | null },
  availableCategorySlugs: Set<string>,
): string {
  if (input.hint) {
    const leafSegment = normalizeText(input.hint.split("/").pop() ?? "");
    const leafCandidates = LEAF_HINT_MAP[leafSegment];
    if (leafCandidates) {
      const matchedLeaf = leafCandidates.find((slug) =>
        availableCategorySlugs.has(slug),
      );
      if (matchedLeaf) {
        return matchedLeaf;
      }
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
