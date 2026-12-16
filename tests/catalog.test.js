import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { filterProducts, findProduct, getActiveProducts, validateCatalog } from "../js/catalog.js";
import { demoService } from "../js/services/demo-service.js";

const products = [
    {
        id: "pizza-a",
        category: "classicas",
        name: "Pizza A",
        description: "Descrição A",
        imageUrl: "assets/pizza-a.jpg",
        priceCents: 1000,
        isAvailable: true,
        isDemo: true
    },
    {
        id: "pizza-b",
        category: "especiais",
        name: "Pizza B",
        description: "Descrição B",
        imageUrl: "assets/pizza-b.jpg",
        priceCents: 2000,
        isAvailable: false,
        isDemo: true
    }
];

test("getActiveProducts keeps only available products without mutating the source", () => {
    const active = getActiveProducts(products);

    assert.deepEqual(active.map(({ id }) => id), ["pizza-a"]);
    assert.equal(products.length, 2);
});

test("findProduct returns the matching record or null", () => {
    assert.equal(findProduct(products, "pizza-a"), products[0]);
    assert.equal(findProduct(products, "missing"), null);
});

test("filterProducts supports all products and category-specific results", () => {
    assert.deepEqual(filterProducts(products, "all"), products);
    assert.deepEqual(filterProducts(products, "classicas"), [products[0]]);
    assert.deepEqual(filterProducts(products, "unknown"), []);
});

test("validateCatalog rejects duplicate IDs and non-integer cent prices", () => {
    assert.throws(() => validateCatalog([products[0], { ...products[0] }]), /duplic/i);
    assert.throws(() => validateCatalog([{ ...products[0], priceCents: 10.5 }]), /preço|cent/i);
});

test("validateCatalog rejects missing fields, unsafe image URLs, and invalid flags", () => {
    assert.throws(() => validateCatalog([{ ...products[0], name: "" }]), /nome|name/i);
    assert.throws(() => validateCatalog([{ ...products[0], imageUrl: "javascript:alert(1)" }]), /imagem|image/i);
    assert.throws(() => validateCatalog([{ ...products[0], isDemo: "true" }]), /demo/i);
});

test("the demo service supplies six pizzas and three combos with local images and fictional integer prices", async () => {
    const catalog = await demoService.getProducts();

    assert.equal(catalog.length, 9);
    assert.equal(new Set(catalog.map(({ id }) => id)).size, 9);
    assert.ok(catalog.every((product) => product.isDemo && product.isAvailable));
    assert.ok(catalog.every((product) => product.imageUrl.startsWith("assets/")));
    assert.ok(catalog.every((product) => Number.isSafeInteger(product.priceCents) && product.priceCents > 0));
    assert.deepEqual(catalog.map(({ id, priceCents }) => [id, priceCents]), [
        ["margherita", 4590],
        ["pepperoni", 5290],
        ["quatro-queijos", 5690],
        ["calabresa", 4990],
        ["frango-cogumelos", 5490],
        ["vegetariana", 4790],
        ["combo-solo", 5290],
        ["combo-dupla", 10490],
        ["combo-familia", 11490]
    ]);
});

test("every demo product image points to an existing local asset", async () => {
    const catalog = await demoService.getProducts();

    await Promise.all(catalog.map(({ imageUrl }) => access(new URL(`../${imageUrl}`, import.meta.url))));
});
