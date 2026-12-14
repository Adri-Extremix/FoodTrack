import type { CanonicalCategorySlug } from "@/domain/taxonomy";

/**
 * Translates Mercadona's internal leaf category IDs into FoodTrack's canonical
 * category slugs so provider taxonomy quirks never leak into our domain model.
 */
export const MERCADONA_CATEGORY_MAP: Readonly<
  Record<number, CanonicalCategorySlug>
> = {
  // Fruta y verdura
  27: "fruta", // Fruta
  28: "ensaladas-preparadas", // Lechuga y ensalada preparada
  29: "verdura", // Verdura

  // Pescado y marisco
  31: "pescado", // Pescado fresco
  32: "marisco", // Marisco
  34: "pescado", // Pescado congelado
  36: "ahumados-y-salazones", // Salazones y ahumados

  // Carne
  37: "cerdo", // Cerdo
  38: "pollo-y-aves", // Aves y pollo
  40: "vacuno-y-otras-carnes", // Vacuno
  42: "vacuno-y-otras-carnes", // Conejo y cordero
  43: "hamburguesas-y-elaborados", // Carne > Embutido (salchichas frescas, butifarra)
  44: "hamburguesas-y-elaborados", // Hamburguesas y picadas
  45: "hamburguesas-y-elaborados", // Empanados y elaborados
  46: "vacuno-y-otras-carnes", // Arreglos
  47: "congelados", // Carne congelada

  // Charcutería y quesos
  48: "jamon-cocido-y-fiambres", // Aves y jamón cocido
  49: "jamon-cocido-y-fiambres", // Chopped y mortadela
  50: "jamon-y-embutido-curado", // Jamón serrano
  51: "jamon-y-embutido-curado", // Embutido curado
  52: "bacon-y-salchichas", // Bacón y salchichas
  53: "quesos", // Queso untable, fresco y especialidades
  54: "quesos", // Queso curado, semicurado y tierno
  56: "quesos", // Queso lonchas, rallado y en porciones
  58: "pate-y-untables", // Paté y sobrasada

  // Panadería y desayuno
  59: "pan", // Pan de horno
  60: "pan", // Pan de molde y otras especialidades
  62: "pan", // Pan tostado y rallado
  64: "pan", // Picos, rosquilletas y picatostes
  65: "bolleria-y-reposteria", // Bollería de horno
  66: "bolleria-y-reposteria", // Bollería envasada
  68: "bolleria-y-reposteria", // Tartas y pasteles
  69: "bolleria-y-reposteria", // Harina y preparado repostería
  71: "papel-y-menaje", // Velas y decoración

  // Lácteos y huevos
  72: "leche-y-bebidas-vegetales", // Leche y bebidas vegetales
  75: "mantequilla-y-nata", // Mantequilla y margarina
  77: "huevos", // Huevos

  // Cereales, galletas, café y desayuno
  78: "cereales-y-galletas", // Cereales
  79: "cereales-y-galletas", // Tortitas
  80: "cereales-y-galletas", // Galletas
  81: "cafe-cacao-e-infusiones", // Café cápsula y monodosis
  83: "cafe-cacao-e-infusiones", // Café molido y en grano
  84: "cafe-cacao-e-infusiones", // Café soluble y otras bebidas
  86: "cafe-cacao-e-infusiones", // Cacao soluble y chocolate a la taza
  88: "cafe-cacao-e-infusiones", // Té e infusiones
  89: "mermelada-miel-y-azucar", // Azúcar y edulcorante
  90: "mermelada-miel-y-azucar", // Mermelada y miel

  // Dulces y snacks
  92: "chocolate", // Chocolate
  95: "golosinas-y-caramelos", // Chicles y caramelos
  97: "golosinas-y-caramelos", // Golosinas
  833: "turrones-y-navidad", // Turrones

  // Zumos
  98: "zumos", // Tomate y otros sabores
  99: "zumos", // Fruta variada
  100: "zumos", // Melocotón y piña
  143: "zumos", // Naranja

  // Postres y yogures
  103: "yogures-y-postres", // Yogures desnatados
  104: "yogures-y-postres", // Yogures naturales y sabores
  105: "yogures-y-postres", // Bífidus
  106: "yogures-y-postres", // Postres de soja
  107: "yogures-y-postres", // Yogures y postres infantiles
  108: "yogures-y-postres", // Yogures líquidos
  109: "yogures-y-postres", // Yogures griegos
  110: "yogures-y-postres", // Flan y natillas
  111: "yogures-y-postres", // Gelatina y otros postres

  // Despensa
  112: "aceite-vinagre-y-sal", // Aceite, vinagre y sal
  115: "especias", // Especias
  116: "salsas-y-tomate", // Mayonesa, ketchup y mostaza
  117: "salsas-y-tomate", // Otras salsas (incluye tomate frito)
  118: "arroz", // Arroz
  120: "pasta-y-fideos", // Pasta y fideos
  121: "legumbres", // Legumbres
  122: "conservas-de-pescado", // Atún y otras conservas de pescado
  123: "conservas-de-pescado", // Berberechos y mejillones
  126: "salsas-y-tomate", // Conservas > Tomate (triturado, pelado, concentrado)
  127: "conservas-vegetales-y-caldos", // Conservas de verdura y frutas
  129: "conservas-vegetales-y-caldos", // Sopa y caldo
  130: "conservas-vegetales-y-caldos", // Gazpacho y cremas

  // Aperitivos
  132: "patatas-fritas-y-snacks", // Patatas fritas y snacks
  133: "frutos-secos", // Frutos secos y fruta desecada
  135: "aceitunas-y-encurtidos", // Aceitunas y encurtidos

  // Platos preparados y congelados
  138: "pizzas", // Pizzas refrigeradas
  140: "platos-preparados", // Platos preparados calientes
  142: "platos-preparados", // Platos preparados fríos
  897: "platos-preparados", // Listo para Comer
  145: "congelados", // Congelados > Fruta y verdura
  147: "congelados", // Congelados > Arroz y pasta
  148: "congelados", // Congelados > Carne
  149: "pescado", // Congelados > Pescado
  150: "marisco", // Congelados > Marisco
  151: "pizzas", // Congelados > Pizzas
  152: "bolleria-y-reposteria", // Congelados > Tartas y churros
  154: "helados", // Congelados > Helados
  155: "congelados", // Congelados > Hielo
  884: "congelados", // Congelados > Rebozados

  // Bebidas
  156: "agua", // Agua
  158: "refrescos", // Refresco de cola
  159: "refrescos", // Refresco de naranja y de limón
  161: "refrescos", // Tónica y bitter
  162: "refrescos", // Refresco de té y sin gas
  163: "refrescos", // Isotónico y energético
  164: "cerveza", // Cerveza
  166: "cerveza", // Cerveza sin alcohol
  168: "vino-y-espumosos", // Tinto de verano y sangría
  169: "vino-y-espumosos", // Vino tinto
  170: "vino-y-espumosos", // Vino blanco
  171: "vino-y-espumosos", // Vino rosado
  173: "vino-y-espumosos", // Vino lambrusco y espumoso
  174: "vino-y-espumosos", // Sidra y cava
  181: "licores", // Licores

  // Cuidado personal y bebé
  185: "higiene-y-cuidado", // Cuidado e higiene facial
  186: "higiene-y-cuidado", // Higiene bucal
  187: "higiene-y-cuidado", // Gel y jabón de manos
  188: "higiene-y-cuidado", // Desodorante
  189: "higiene-y-cuidado", // Cuidado corporal
  190: "higiene-y-cuidado", // Higiene íntima
  191: "higiene-y-cuidado", // Depilación
  192: "higiene-y-cuidado", // Afeitado y cuidado para hombre
  194: "higiene-y-cuidado", // Manicura y pedicura
  196: "higiene-y-cuidado", // Perfume y colonia
  198: "higiene-y-cuidado", // Protector solar y aftersun
  199: "higiene-y-cuidado", // Champú
  201: "higiene-y-cuidado", // Acondicionador y mascarilla
  202: "higiene-y-cuidado", // Fijación cabello
  203: "higiene-y-cuidado", // Coloración cabello
  206: "higiene-y-cuidado", // Bases de maquillaje y corrector
  207: "higiene-y-cuidado", // Colorete y polvos
  208: "higiene-y-cuidado", // Labios
  210: "higiene-y-cuidado", // Ojos
  212: "higiene-y-cuidado", // Pinceles y brochas
  213: "parafarmacia", // Fitoterapia
  214: "parafarmacia", // Parafarmacia
  216: "bebe", // Alimentación infantil
  217: "bebe", // Toallitas y pañales
  218: "bebe", // Higiene y cuidado bebé
  219: "bebe", // Biberón y chupete

  // Mascotas
  221: "perro", // Perro
  222: "gato-y-mascotas", // Gato
  225: "gato-y-mascotas", // Otros mascotas

  // Hogar y limpieza
  226: "ropa-y-vajilla", // Detergente y suavizante ropa
  229: "ropa-y-vajilla", // Limpieza vajilla
  230: "limpieza-hogar", // Limpieza cocina
  231: "limpieza-hogar", // Limpieza baño y WC
  232: "limpieza-hogar", // Limpieza muebles y multiusos
  233: "limpieza-hogar", // Limpiahogar y friegasuelos
  234: "limpieza-hogar", // Lejía y líquidos fuertes
  235: "limpieza-hogar", // Limpiacristales
  237: "limpieza-hogar", // Estropajo, bayeta y guantes
  238: "papel-y-menaje", // Papel higiénico y celulosa
  239: "papel-y-menaje", // Pilas y bolsas de basura
  241: "limpieza-hogar", // Insecticida y ambientador
  243: "papel-y-menaje", // Menaje y conservación de alimentos
  244: "limpieza-hogar", // Utensilios de limpieza y calzado
};

export function translateMercadonaCategory(
  externalId: number | null | undefined,
): CanonicalCategorySlug | null {
  if (typeof externalId !== "number" || !Number.isFinite(externalId)) {
    return null;
  }
  return MERCADONA_CATEGORY_MAP[externalId] ?? null;
}
