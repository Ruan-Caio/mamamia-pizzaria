import test from "node:test";
import assert from "node:assert/strict";
import { createWhatsAppDemoLink, isLocalDemoHost } from "../js/whatsapp-demo.js";

const order = {
    orderNumber: "MAMA-DEMO-ABC12345",
    status: "demo",
    isDemo: true,
    items: [{
        productId: "margherita",
        name: "Pizza Margherita",
        quantity: 2,
        unitPriceCents: 4590,
        subtotalCents: 9180
    }],
    totalCents: 9180,
    isRemote: true
};

test("createWhatsAppDemoLink normalizes a formatted Brazilian number and pre-fills a demo summary", () => {
    const link = new URL(createWhatsAppDemoLink("+55 (11) 99999-9999", order));
    assert.equal(link.origin + link.pathname, "https://wa.me/5511999999999");
    const message = link.searchParams.get("text").replace(/\u00a0/g, " ");
    assert.match(message, /Pedido demonstrativo Mamamia/);
    assert.match(message, /MAMA-DEMO-ABC12345/);
    assert.match(message, /2 x Pizza Margherita — R\$ 45,90 cada \| subtotal R\$ 91,80/);
    assert.match(message, /Total demonstrativo: R\$ 91,80/);
    assert.match(message, /fictício|teste/i);
});

test("createWhatsAppDemoLink rejects missing or non-Brazilian phone numbers", () => {
    for (const phone of ["", "(11) 99999-9999", "5555", "55 11 abc", "00 55 11 99999 9999"]) {
        assert.throws(() => createWhatsAppDemoLink(phone, order), /número|telefone/i);
    }
});

test("createWhatsAppDemoLink rejects non-demo, empty, and malformed orders", () => {
    assert.throws(() => createWhatsAppDemoLink("5511999999999", { ...order, isDemo: false }), /demonstrativo|demo/i);
    assert.throws(() => createWhatsAppDemoLink("5511999999999", { ...order, items: [] }), /item|pedido|order/i);
    assert.throws(() => createWhatsAppDemoLink("5511999999999", { ...order, totalCents: 1 }), /total|subtotal/i);
    assert.throws(() => createWhatsAppDemoLink("5511999999999", {
        ...order,
        items: [{ ...order.items[0], subtotalCents: 1 }]
    }), /subtotal|total/i);
});

test("createWhatsAppDemoLink supports the Supabase order snapshot without including personal data", () => {
    const message = new URL(createWhatsAppDemoLink("5511999999999", order)).searchParams.get("text");
    assert.match(message, /Pedido demonstrativo Mamamia/);
    assert.doesNotMatch(message, /endereço|telefone|e-mail|pagamento/i);
});

test("isLocalDemoHost allows only loopback hosts for the temporary phone field", () => {
    assert.equal(isLocalDemoHost("localhost"), true);
    assert.equal(isLocalDemoHost("127.0.0.1"), true);
    assert.equal(isLocalDemoHost("::1"), true);
    assert.equal(isLocalDemoHost("localhost.example.com"), false);
    assert.equal(isLocalDemoHost("mamamia.example"), false);
});
