import test from "node:test";
import assert from "node:assert/strict";
import { addItem, createCart } from "../js/cart.js";
import { clearStoredCart, readCart, writeCart } from "../js/storage.js";

const products = [{ id: "pizza-a", name: "Pizza A", priceCents: 1250, isAvailable: true }];

function createMemoryStorage(initialValue = null) {
    let value = initialValue;
    return {
        getItem() { return value; },
        setItem(_key, nextValue) { value = nextValue; },
        removeItem() { value = null; }
    };
}

test("readCart distinguishes a new empty cart from recovered data", () => {
    assert.deepEqual(readCart(createMemoryStorage(), products), {
        cart: createCart(),
        available: true,
        recovered: false
    });
    assert.equal(readCart(createMemoryStorage("{"), products).recovered, true);
});

test("readCart drops stale rows and reports recovery", () => {
    const storage = createMemoryStorage(JSON.stringify([
        { productId: "pizza-a", quantity: 2 },
        { productId: "old-pizza", quantity: 1 }
    ]));
    const result = readCart(storage, products);

    assert.deepEqual([...result.cart], [["pizza-a", 2]]);
    assert.equal(result.available, true);
    assert.equal(result.recovered, true);
});

test("readCart keeps the app usable when storage throws", () => {
    const storage = { getItem() { throw new Error("blocked"); } };
    const result = readCart(storage, products);

    assert.deepEqual([...result.cart], []);
    assert.equal(result.available, false);
    assert.equal(result.recovered, false);
});

test("writeCart and clearStoredCart report storage failures instead of throwing", () => {
    const cart = addItem(createCart(), "pizza-a", products);
    const throwingStorage = {
        setItem() { throw new Error("full"); },
        removeItem() { throw new Error("blocked"); }
    };

    assert.equal(writeCart(throwingStorage, cart), false);
    assert.equal(clearStoredCart(throwingStorage), false);
});

test("writeCart stores serializable cart state", () => {
    const storage = createMemoryStorage();
    const cart = addItem(createCart(), "pizza-a", products, 3);

    assert.equal(writeCart(storage, cart), true);
    assert.deepEqual(readCart(storage, products).cart, cart);
});
