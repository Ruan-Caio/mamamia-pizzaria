import { createCart, restoreCart, serializeCart } from "./cart.js";

export const CART_STORAGE_KEY = "mamamia-demo-cart-v1";

export function readCart(storage, products) {
    let serialized;
    try {
        serialized = storage.getItem(CART_STORAGE_KEY);
    } catch {
        return { cart: createCart(), available: false, recovered: false };
    }

    if (serialized === null) {
        return { cart: createCart(), available: true, recovered: false };
    }

    let parsed;
    try {
        parsed = JSON.parse(serialized);
    } catch {
        return { cart: createCart(), available: true, recovered: true };
    }

    const cart = restoreCart(serialized, products);
    const canonicalEntries = [...cart].map(([productId, quantity]) => ({ productId, quantity }));
    const originalEntries = Array.isArray(parsed)
        ? parsed.map((entry) => entry && ({ productId: entry.productId, quantity: entry.quantity }))
        : null;
    const recovered = JSON.stringify(canonicalEntries) !== JSON.stringify(originalEntries);

    return { cart, available: true, recovered };
}

export function writeCart(storage, cart) {
    try {
        storage.setItem(CART_STORAGE_KEY, serializeCart(cart));
        return true;
    } catch {
        return false;
    }
}

export function clearStoredCart(storage) {
    try {
        storage.removeItem(CART_STORAGE_KEY);
        return true;
    } catch {
        return false;
    }
}
