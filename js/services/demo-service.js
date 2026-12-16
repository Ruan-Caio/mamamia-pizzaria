import { validateCatalog } from "../catalog.js";
import { createDemoOrder as buildDemoOrder } from "../orders.js";
import { createDataService } from "./data-service.js";

const demoProducts = validateCatalog([
    {
        id: "margherita",
        category: "classicas",
        name: "Pizza Margherita",
        description: "Massa fina, molho de tomate, mussarela e manjericão fresco.",
        imageUrl: "assets/pizza-margherita.jpg",
        priceCents: 4590,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "pepperoni",
        category: "classicas",
        name: "Pizza Pepperoni",
        description: "Massa fina, molho de tomate, mussarela e pepperoni.",
        imageUrl: "assets/pizza-pepperoni.jpg",
        priceCents: 5290,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "quatro-queijos",
        category: "especiais",
        name: "Pizza Quatro Queijos",
        description: "Massa fina, molho de tomate, mussarela, gorgonzola, parmesão e provolone.",
        imageUrl: "assets/pizza-quatro-queijos.jpg",
        priceCents: 5690,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "calabresa",
        category: "classicas",
        name: "Pizza Calabresa",
        description: "Molho de tomate, mussarela e calabresa fatiada.",
        imageUrl: "assets/pizza-calabresa.jpg",
        priceCents: 4990,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "frango-cogumelos",
        category: "especiais",
        name: "Frango & Cogumelos",
        description: "Frango temperado, cogumelos, pimentões e mussarela.",
        imageUrl: "assets/pizza-frango-cogumelos.jpg",
        priceCents: 5490,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "vegetariana",
        category: "classicas",
        name: "Pizza da Horta",
        description: "Milho, azeitonas, abobrinha, pimentões e cebola sobre mussarela.",
        imageUrl: "assets/pizza-vegetariana.jpg",
        priceCents: 4790,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "combo-solo",
        category: "combos",
        name: "Combo Solo — Margherita + lata",
        description: "Pizza Margherita individual com refrigerante em lata.",
        imageUrl: "assets/pizza-margherita.jpg",
        priceCents: 5290,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "combo-dupla",
        category: "combos",
        name: "Combo a Dois — Pepperoni + Margherita + 1,5 L",
        description: "Pizza Pepperoni, Pizza Margherita e refrigerante de 1,5 L.",
        imageUrl: "assets/pizza-pepperoni.jpg",
        priceCents: 10490,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "combo-familia",
        category: "combos",
        name: "Combo Família — Calabresa + Quatro Queijos + 2 L",
        description: "Pizza Calabresa, Pizza Quatro Queijos e refrigerante de 2 L.",
        imageUrl: "assets/pizza-quatro-queijos.jpg",
        priceCents: 11490,
        isAvailable: true,
        isDemo: true
    }
]);

export const demoService = createDataService({
    async getProducts() {
        return demoProducts.map((product) => ({ ...product }));
    },

    async createDemoOrder(cart) {
        return { ...buildDemoOrder(cart, demoProducts), isRemote: false };
    }
});
