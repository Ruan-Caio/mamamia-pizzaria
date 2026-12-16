import { summarizeCart } from "./cart.js";

function generateDefaultId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function createOrderNumber(makeId) {
    if (typeof makeId !== "function") {
        throw new TypeError("O gerador do identificador precisa ser uma função.");
    }

    const token = String(makeId()).replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase();
    if (token.length !== 8) {
        throw new TypeError("Não foi possível gerar um identificador demonstrativo válido.");
    }

    return `MAMA-DEMO-${token}`;
}

export function createDemoOrder(cart, products, makeId = generateDefaultId) {
    const summary = summarizeCart(cart, products);

    if (summary.items.length === 0) {
        throw new RangeError("Não é possível finalizar um pedido demonstrativo vazio.");
    }
    if (summary.items.some(({ product }) => product.isDemo !== true)) {
        throw new RangeError("Este fluxo aceita somente produtos demonstrativos.");
    }

    const items = summary.items.map(({ product, quantity, unitPriceCents, subtotalCents }) => ({
        productId: product.id,
        productName: product.name,
        quantity,
        unitPriceCents,
        subtotalCents
    }));

    return {
        orderNumber: createOrderNumber(makeId),
        status: "demo",
        isDemo: true,
        items,
        totalCents: summary.totalCents
    };
}
