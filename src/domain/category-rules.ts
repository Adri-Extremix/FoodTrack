import { normalizeText } from "./units";

interface CategoryRule {
  targetSlugCandidates: string[];
  keywords: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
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
      "ipa",
    ],
  },
  {
    targetSlugCandidates: ["vino-tinto", "vino-blanco", "bodega"],
    keywords: ["vino", "rioja", "ribera del duero", "verdejo", "albariño", "albarino", "cava"],
  },
  {
    targetSlugCandidates: ["verdura"],
    keywords: [
      "tomate",
      "lechuga",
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
    keywords: ["aceite de oliva", "aceite de girasol", "vinagre", "sal fina", "sal marina"],
  },
  {
    targetSlugCandidates: ["leche-y-bebidas-vegetales", "huevos-leche-y-mantequilla"],
    keywords: ["leche", "bebida de avena", "bebida de soja", "bebida de almendra"],
  },
  {
    targetSlugCandidates: ["huevos"],
    keywords: ["huevo", "huevos"],
  },
  {
    targetSlugCandidates: ["yogures-y-postres", "postres-y-yogures"],
    keywords: ["yogur", "kefir", "natillas", "flan", "cuajada"],
  },
  {
    targetSlugCandidates: ["queso", "queso-curado-semicurado-y-tierno", "queso-untable-fresco-y-especialidades"],
    keywords: ["queso", "mozzarella", "parmesano", "gouda", "cheddar", "burrata", "brie", "manchego"],
  },
  {
    targetSlugCandidates: ["aves-y-pollo", "carne"],
    keywords: ["pollo", "pavo", "pechuga", "muslo", "contramuslo", "alitas"],
  },
  {
    targetSlugCandidates: ["cerdo", "vacuno", "carne"],
    keywords: ["cerdo", "lomo", "solomillo", "ternera", "vacuno", "entrecot", "hamburguesa", "carne picada"],
  },
  {
    targetSlugCandidates: ["embutido-curado", "jamon-serrano", "aves-y-jamon-cocido", "charcuteria-y-quesos"],
    keywords: ["jamon", "fuet", "chorizo", "salchichon", "lomo embuchado", "mortadela", "bacon", "beicon"],
  },
  {
    targetSlugCandidates: ["pescado-fresco", "marisco", "marisco-y-pescado"],
    keywords: ["salmon", "merluza", "dorada", "lubina", "bacalao", "atun", "langostino", "gamba", "calamar", "mejillon"],
  },
  {
    targetSlugCandidates: ["pasta-y-fideos", "arroz-legumbres-y-pasta"],
    keywords: ["pasta", "espagueti", "macarron", "tallarin", "fideo", "lasana", "tortellini", "ravioli"],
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
    keywords: ["pan ", "baguette", "barra", "pan de molde", "croissant", "magdalena", "bizcocho"],
  },
  {
    targetSlugCandidates: ["cafe-molido-y-en-grano", "cafe-capsulas-y-monodosis", "cacao-cafe-e-infusiones"],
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
    targetSlugCandidates: ["refresco-de-cola", "refresco-de-naranja-y-de-limon", "agua-y-refrescos"],
    keywords: ["coca-cola", "coca cola", "pepsi", "fanta", "refresco", "tonica", "aquarius", "nestea"],
  },
  {
    targetSlugCandidates: ["agua"],
    keywords: ["agua mineral", "agua con gas"],
  },
  {
    targetSlugCandidates: ["patatas-fritas-y-snacks", "frutos-secos-y-fruta-desecada", "aperitivos"],
    keywords: ["patatas fritas", "nachos", "almendra", "nueces", "pistacho", "cacahuete", "aceituna"],
  },
  {
    targetSlugCandidates: ["pizzas", "congelados"],
    keywords: ["pizza", "helado", "congelado", "croqueta"],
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

  const haystack = normalizeText(`${input.name} ${input.hint ?? ""}`);

  for (const rule of CATEGORY_RULES) {
    const matchedKeyword = rule.keywords.some((kw) =>
      haystack.includes(normalizeText(kw)),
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

  return "otros";
}
