import { findProduct } from "./catalog.js";

export const MAX_CART_QUANTITY = 99;

export function createCart() {
    return new Map();
}

function assertValidQuantity(quantity, { allowZero = false } = {}) {
    const lowerBound = allowZero ? 0 : 1;
    if (!Number.isInteger(quantity) || quantity < lowerBound || quantity > MAX_CART_QUANTITY) {
        throw new RangeError(`A quantidade deve ser um número inteiro entre ${lowerBound || 1} e ${MAX_CART_QUANTITY}.`);
    }
}

export function addItem(cart, productId, products, quantity = 1) {
    assertValidQuantity(quantity);
    const product = findProduct(products, productId);

    if (!product) {
        throw new RangeError("O produto não existe no catálogo.");
    }
    if (!product.isAvailable) {
        throw new RangeError("Este produto está indisponível.");
    }

    const nextQuantity = (cart.get(productId) ?? 0) + quantity;
    assertValidQuantity(nextQuantity);

    const nextCart = new Map(cart);
    nextCart.set(productId, nextQuantity);
    return nextCart;
}

export function setQuantity(cart, productId, quantity) {
    assertValidQuantity(quantity, { allowZero: true });

    if (!cart.has(productId)) {
        throw new RangeError("O item não existe no carrinho.");
    }

    const nextCart = new Map(cart);
    if (quantity === 0) nextCart.delete(productId);
    else nextCart.set(productId, quantity);
    return nextCart;
}

export function removeItem(cart, productId) {
    const nextCart = new Map(cart);
    nextCart.delete(productId);
    return nextCart;
}

export function clearCart() {
    return createCart();
}

export function summarizeCart(cart, products) {
    const items = [];
    let itemCount = 0;
    let totalCents = 0;

    for (const [productId, quantity] of cart) {
        assertValidQuantity(quantity);
        const product = findProduct(products, productId);

        if (!product || !product.isAvailable) {
            throw new RangeError("O carrinho contém um produto inexistente ou indisponível.");
        }
        if (!Number.isSafeInteger(product.priceCents) || product.priceCents < 0) {
            throw new RangeError("O catálogo contém um preço inválido.");
        }

        const subtotalCents = product.priceCents * quantity;
        if (!Number.isSafeInteger(subtotalCents) || !Number.isSafeInteger(totalCents + subtotalCents)) {
            throw new RangeError("O total do carrinho excede o limite numérico permitido.");
        }

        items.push({ product, quantity, unitPriceCents: product.priceCents, subtotalCents });
        itemCount += quantity;
        totalCents += subtotalCents;
    }

    return { items, itemCount, totalCents };
}

export function serializeCart(cart) {
    return JSON.stringify(
        [...cart].map(([productId, quantity]) => ({ productId, quantity }))
    );
}

export function restoreCart(serialized, products) {
    let entries;
    try {
        entries = JSON.parse(serialized);
    } catch {
        return createCart();
    }

    if (!Array.isArray(entries)) return createCart();

    let cart = createCart();
    for (const entry of entries) {
        if (!entry || typeof entry.productId !== "string") continue;

        const product = findProduct(products, entry.productId);
        if (!product?.isAvailable || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > MAX_CART_QUANTITY) {
            continue;
        }

        const nextQuantity = (cart.get(product.id) ?? 0) + entry.quantity;
        if (nextQuantity > MAX_CART_QUANTITY) continue;
        cart.set(product.id, nextQuantity);
    }

    return cart;
}
