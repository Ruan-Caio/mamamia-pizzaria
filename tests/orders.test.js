import test from "node:test";
import assert from "node:assert/strict";
import { createCart, addItem } from "../js/cart.js";
import { createDemoOrder } from "../js/orders.js";
import { createDataService } from "../js/services/data-service.js";
import { demoService } from "../js/services/demo-service.js";

const products = [
    { id: "pizza-a", name: "Pizza A", priceCents: 1250, isAvailable: true, isDemo: true },
    { id: "sold-out", name: "Indisponível", priceCents: 500, isAvailable: false, isDemo: true }
];

test("createDemoOrder rejects an empty cart", () => {
    assert.throws(() => createDemoOrder(createCart(), products), /vazio|empty/i);
});

test("createDemoOrder rejects unknown, unavailable, and invalid cart items", () => {
    assert.throws(() => createDemoOrder(new Map([["missing", 1]]), products), /produto|product/i);
    assert.throws(() => createDemoOrder(new Map([["sold-out", 1]]), products), /produto|product|disponível/i);
    assert.throws(() => createDemoOrder(new Map([["pizza-a", 0]]), products), /quantidade|quantity/i);
});

test("createDemoOrder snapshots catalog prices and computes the total in cents", () => {
    const cart = addItem(createCart(), "pizza-a", products, 2);
    cart.set("pizza-a", 2);
    const order = createDemoOrder(cart, products, () => "1234abcd-5678");

    assert.equal(order.orderNumber, "MAMA-DEMO-1234ABCD");
    assert.equal(order.status, "demo");
    assert.equal(order.isDemo, true);
    assert.equal(order.totalCents, 2500);
    assert.deepEqual(order.items, [{
        productId: "pizza-a",
        productName: "Pizza A",
        quantity: 2,
        unitPriceCents: 1250,
        subtotalCents: 2500
    }]);
    assert.ok(!("customer" in order) && !("phone" in order) && !("address" in order));
});

test("createDataService requires both asynchronous adapter methods", async () => {
    assert.throws(() => createDataService({ getProducts() {} }), /createDemoOrder/i);
    const service = createDataService({
        async getProducts() { return []; },
        async createDemoOrder() { return { status: "demo" }; }
    });

    assert.deepEqual(await service.getProducts(), []);
    assert.deepEqual(await service.createDemoOrder(createCart()), { status: "demo" });
});

test("demoService creates local orders without personal information", async () => {
    const catalog = await demoService.getProducts();
    const cart = addItem(createCart(), "margherita", catalog);
    const order = await demoService.createDemoOrder(cart);

    assert.equal(order.status, "demo");
    assert.equal(order.isDemo, true);
    assert.match(order.orderNumber, /^MAMA-DEMO-[A-F0-9]{8}$/);
    assert.equal(order.totalCents, 4590);
    assert.equal("phone" in order, false);
    assert.equal("email" in order, false);
});
