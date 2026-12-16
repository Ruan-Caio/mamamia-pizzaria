import test from "node:test";
import assert from "node:assert/strict";
import {
    addItem,
    clearCart,
    createCart,
    removeItem,
    restoreCart,
    serializeCart,
    setQuantity,
    summarizeCart
} from "../js/cart.js";

const products = [
    { id: "pizza-a", name: "Pizza A", priceCents: 1250, isAvailable: true },
    { id: "pizza-b", name: "Pizza B", priceCents: 2799, isAvailable: true },
    { id: "sold-out", name: "Indisponível", priceCents: 500, isAvailable: false }
];

test("createCart returns an empty Map", () => {
    assert.deepEqual(createCart(), new Map());
});

test("addItem adds and merges quantities without mutating the previous cart", () => {
    const empty = createCart();
    const one = addItem(empty, "pizza-a", products);
    const two = addItem(one, "pizza-a", products, 2);

    assert.deepEqual([...empty], []);
    assert.equal(one.get("pizza-a"), 1);
    assert.equal(two.get("pizza-a"), 3);
});

test("addItem rejects unknown, unavailable, fractional, zero, negative, and over-limit quantities", () => {
    const cart = createCart();

    assert.throws(() => addItem(cart, "missing", products), /produto|product/i);
    assert.throws(() => addItem(cart, "sold-out", products), /disponível|available/i);
    for (const quantity of [0, -1, 1.2, 100]) {
        assert.throws(() => addItem(cart, "pizza-a", products, quantity), /quantidade|quantity/i);
    }
});

test("setQuantity updates or removes an existing item", () => {
    const cart = addItem(createCart(), "pizza-a", products);

    assert.equal(setQuantity(cart, "pizza-a", 4).get("pizza-a"), 4);
    assert.equal(setQuantity(cart, "pizza-a", 0).has("pizza-a"), false);
    assert.throws(() => setQuantity(cart, "pizza-a", -1), /quantidade|quantity/i);
    assert.throws(() => setQuantity(cart, "missing", 1), /carrinho|cart/i);
});

test("removeItem and clearCart return empty carts without mutating the source", () => {
    const cart = addItem(addItem(createCart(), "pizza-a", products), "pizza-b", products);

    assert.deepEqual([...removeItem(cart, "pizza-a")], [["pizza-b", 1]]);
    assert.deepEqual([...clearCart()], []);
    assert.equal(cart.size, 2);
});

test("summarizeCart derives item subtotals and the total from catalog cents", () => {
    const cart = addItem(addItem(createCart(), "pizza-a", products, 2), "pizza-b", products);
    const summary = summarizeCart(cart, products);

    assert.equal(summary.itemCount, 3);
    assert.equal(summary.items[0].unitPriceCents, 1250);
    assert.equal(summary.items[0].subtotalCents, 2500);
    assert.equal(summary.totalCents, 5299);
});

test("serializeCart stores only product IDs and quantities", () => {
    const serialized = serializeCart(addItem(createCart(), "pizza-a", products, 2));

    assert.deepEqual(JSON.parse(serialized), [{ productId: "pizza-a", quantity: 2 }]);
    assert.doesNotMatch(serialized, /price|cents|1250/i);
});

test("restoreCart ignores client prices and drops invalid, unknown, inactive, or excessive stored rows", () => {
    const serialized = JSON.stringify([
        { productId: "pizza-a", quantity: 2, priceCents: 1 },
        { productId: "missing", quantity: 3 },
        { productId: "sold-out", quantity: 1 },
        { productId: "pizza-b", quantity: 1.5 },
        { productId: "pizza-b", quantity: 100 }
    ]);
    const restored = restoreCart(serialized, products);

    assert.deepEqual([...restored], [["pizza-a", 2]]);
    assert.equal(summarizeCart(restored, products).totalCents, 2500);
});

test("restoreCart returns an empty cart for malformed JSON or non-array data", () => {
    assert.deepEqual([...restoreCart("{", products)], []);
    assert.deepEqual([...restoreCart(JSON.stringify({ productId: "pizza-a" }), products)], []);
});
