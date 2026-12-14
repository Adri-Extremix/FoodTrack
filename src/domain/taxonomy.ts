export interface CanonicalCategoryDefinition {
  slug: string;
  name: string;
  parentSlug: string | null;
}

export const CANONICAL_ROOT_CATEGORIES = [
  { slug: "fruta-y-verdura", name: "Fruta y verdura", parentSlug: null },
  { slug: "carne", name: "Carne", parentSlug: null },
  { slug: "pescado-y-marisco", name: "Pescado y marisco", parentSlug: null },
  { slug: "charcuteria-y-quesos", name: "Charcutería y quesos", parentSlug: null },
  { slug: "lacteos-y-huevos", name: "Lácteos y huevos", parentSlug: null },
  { slug: "panaderia-y-desayuno", name: "Panadería y desayuno", parentSlug: null },
  { slug: "despensa", name: "Despensa", parentSlug: null },
  { slug: "dulces-y-snacks", name: "Dulces y snacks", parentSlug: null },
  {
    slug: "preparados-y-congelados",
    name: "Platos preparados y congelados",
    parentSlug: null,
  },
  { slug: "bebidas", name: "Bebidas", parentSlug: null },
  { slug: "hogar-y-limpieza", name: "Hogar y limpieza", parentSlug: null },
  {
    slug: "cuidado-personal-y-bebe",
    name: "Cuidado personal y bebé",
    parentSlug: null,
  },
  { slug: "mascotas", name: "Mascotas", parentSlug: null },
  { slug: "otros", name: "Otros", parentSlug: null },
] as const;

export const CANONICAL_LEAF_CATEGORIES = [
  // Fruta y verdura
  { slug: "fruta", name: "Fruta", parentSlug: "fruta-y-verdura" },
  { slug: "verdura", name: "Verdura", parentSlug: "fruta-y-verdura" },
  {
    slug: "ensaladas-preparadas",
    name: "Ensaladas preparadas",
    parentSlug: "fruta-y-verdura",
  },

  // Carne
  { slug: "pollo-y-aves", name: "Pollo y aves", parentSlug: "carne" },
  { slug: "cerdo", name: "Cerdo", parentSlug: "carne" },
  {
    slug: "vacuno-y-otras-carnes",
    name: "Vacuno y otras carnes",
    parentSlug: "carne",
  },
  {
    slug: "hamburguesas-y-elaborados",
    name: "Hamburguesas y elaborados",
    parentSlug: "carne",
  },

  // Pescado y marisco
  { slug: "pescado", name: "Pescado", parentSlug: "pescado-y-marisco" },
  { slug: "marisco", name: "Marisco", parentSlug: "pescado-y-marisco" },
  {
    slug: "ahumados-y-salazones",
    name: "Ahumados y salazones",
    parentSlug: "pescado-y-marisco",
  },

  // Charcutería y quesos
  {
    slug: "jamon-y-embutido-curado",
    name: "Jamón y embutido curado",
    parentSlug: "charcuteria-y-quesos",
  },
  {
    slug: "jamon-cocido-y-fiambres",
    name: "Jamón cocido y fiambres",
    parentSlug: "charcuteria-y-quesos",
  },
  {
    slug: "bacon-y-salchichas",
    name: "Bacón y salchichas",
    parentSlug: "charcuteria-y-quesos",
  },
  { slug: "quesos", name: "Quesos", parentSlug: "charcuteria-y-quesos" },
  {
    slug: "pate-y-untables",
    name: "Paté y untables",
    parentSlug: "charcuteria-y-quesos",
  },

  // Lácteos y huevos
  { slug: "huevos", name: "Huevos", parentSlug: "lacteos-y-huevos" },
  {
    slug: "leche-y-bebidas-vegetales",
    name: "Leche y bebidas vegetales",
    parentSlug: "lacteos-y-huevos",
  },
  {
    slug: "mantequilla-y-nata",
    name: "Mantequilla, margarina y nata",
    parentSlug: "lacteos-y-huevos",
  },
  {
    slug: "yogures-y-postres",
    name: "Yogures y postres lácteos",
    parentSlug: "lacteos-y-huevos",
  },

  // Panadería y desayuno
  { slug: "pan", name: "Pan", parentSlug: "panaderia-y-desayuno" },
  {
    slug: "bolleria-y-reposteria",
    name: "Bollería y repostería",
    parentSlug: "panaderia-y-desayuno",
  },
  {
    slug: "cereales-y-galletas",
    name: "Cereales y galletas",
    parentSlug: "panaderia-y-desayuno",
  },
  {
    slug: "cafe-cacao-e-infusiones",
    name: "Café, cacao e infusiones",
    parentSlug: "panaderia-y-desayuno",
  },
  {
    slug: "mermelada-miel-y-azucar",
    name: "Mermelada, miel y azúcar",
    parentSlug: "panaderia-y-desayuno",
  },

  // Despensa
  {
    slug: "aceite-vinagre-y-sal",
    name: "Aceite, vinagre y sal",
    parentSlug: "despensa",
  },
  {
    slug: "salsas-y-tomate",
    name: "Salsas y tomate",
    parentSlug: "despensa",
  },
  { slug: "especias", name: "Especias", parentSlug: "despensa" },
  { slug: "arroz", name: "Arroz", parentSlug: "despensa" },
  { slug: "pasta-y-fideos", name: "Pasta y fideos", parentSlug: "despensa" },
  { slug: "legumbres", name: "Legumbres", parentSlug: "despensa" },
  {
    slug: "conservas-de-pescado",
    name: "Conservas de pescado",
    parentSlug: "despensa",
  },
  {
    slug: "conservas-vegetales-y-caldos",
    name: "Conservas vegetales y caldos",
    parentSlug: "despensa",
  },

  // Dulces y snacks
  {
    slug: "chocolate",
    name: "Chocolate y bombones",
    parentSlug: "dulces-y-snacks",
  },
  {
    slug: "turrones-y-navidad",
    name: "Turrones y dulces navideños",
    parentSlug: "dulces-y-snacks",
  },
  {
    slug: "golosinas-y-caramelos",
    name: "Golosinas y caramelos",
    parentSlug: "dulces-y-snacks",
  },
  { slug: "frutos-secos", name: "Frutos secos", parentSlug: "dulces-y-snacks" },
  {
    slug: "patatas-fritas-y-snacks",
    name: "Patatas fritas y snacks",
    parentSlug: "dulces-y-snacks",
  },
  {
    slug: "aceitunas-y-encurtidos",
    name: "Aceitunas y encurtidos",
    parentSlug: "dulces-y-snacks",
  },

  // Platos preparados y congelados
  { slug: "pizzas", name: "Pizzas", parentSlug: "preparados-y-congelados" },
  {
    slug: "platos-preparados",
    name: "Platos preparados",
    parentSlug: "preparados-y-congelados",
  },
  { slug: "helados", name: "Helados", parentSlug: "preparados-y-congelados" },
  {
    slug: "congelados",
    name: "Congelados",
    parentSlug: "preparados-y-congelados",
  },

  // Bebidas
  { slug: "agua", name: "Agua", parentSlug: "bebidas" },
  { slug: "refrescos", name: "Refrescos", parentSlug: "bebidas" },
  { slug: "zumos", name: "Zumos", parentSlug: "bebidas" },
  { slug: "cerveza", name: "Cerveza", parentSlug: "bebidas" },
  {
    slug: "vino-y-espumosos",
    name: "Vino y espumosos",
    parentSlug: "bebidas",
  },
  { slug: "licores", name: "Licores", parentSlug: "bebidas" },

  // Hogar y limpieza
  {
    slug: "limpieza-hogar",
    name: "Limpieza del hogar",
    parentSlug: "hogar-y-limpieza",
  },
  {
    slug: "ropa-y-vajilla",
    name: "Ropa y vajilla",
    parentSlug: "hogar-y-limpieza",
  },
  {
    slug: "papel-y-menaje",
    name: "Papel y menaje",
    parentSlug: "hogar-y-limpieza",
  },

  // Cuidado personal y bebé
  {
    slug: "higiene-y-cuidado",
    name: "Higiene y cuidado personal",
    parentSlug: "cuidado-personal-y-bebe",
  },
  { slug: "bebe", name: "Bebé", parentSlug: "cuidado-personal-y-bebe" },
  {
    slug: "parafarmacia",
    name: "Parafarmacia",
    parentSlug: "cuidado-personal-y-bebe",
  },

  // Mascotas
  { slug: "perro", name: "Perro", parentSlug: "mascotas" },
  {
    slug: "gato-y-mascotas",
    name: "Gato y otras mascotas",
    parentSlug: "mascotas",
  },
] as const;

export const CANONICAL_CATEGORIES: readonly CanonicalCategoryDefinition[] = [
  ...CANONICAL_ROOT_CATEGORIES,
  ...CANONICAL_LEAF_CATEGORIES,
];

export type CanonicalRootCategorySlug =
  (typeof CANONICAL_ROOT_CATEGORIES)[number]["slug"];
export type CanonicalLeafCategorySlug =
  (typeof CANONICAL_LEAF_CATEGORIES)[number]["slug"];
export type CanonicalCategorySlug =
  | CanonicalLeafCategorySlug
  | "otros";

export const CANONICAL_CATEGORY_SLUGS = new Set<string>(
  CANONICAL_CATEGORIES.map((c) => c.slug),
);

export const CANONICAL_ASSIGNABLE_SLUGS = new Set<CanonicalCategorySlug>([
  ...CANONICAL_LEAF_CATEGORIES.map((c) => c.slug),
  "otros",
]);

export function isCanonicalAssignableSlug(
  value: string | null | undefined,
): value is CanonicalCategorySlug {
  return (
    typeof value === "string" &&
    CANONICAL_ASSIGNABLE_SLUGS.has(value as CanonicalCategorySlug)
  );
}
