import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseService } from "../js/services/supabase-service.js";

const publicJwt = `header.${Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url")}.signature`;

function response(body, { ok = true, status = 200 } = {}) {
    return { ok, status, async json() { return body; } };
}

test("createSupabaseService rejects malformed URLs and private service keys", () => {
    assert.throws(() => createSupabaseService({ url: "not a url", anonKey: publicJwt }), /URL/i);
    const serviceJwt = `header.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.signature`;
    assert.throws(() => createSupabaseService({ url: "https://project.supabase.co", anonKey: serviceJwt }), /privad|public|publishable|anon/i);
    assert.throws(() => createSupabaseService({ url: "https://project.supabase.co", anonKey: "sb_secret_private" }), /privad|public|publishable|anon/i);
});

test("getProducts requests only active demo rows and maps database fields to the catalog contract", async () => {
    let request;
    const service = createSupabaseService({
        url: "https://project.supabase.co/",
        anonKey: publicJwt,
        fetchImpl: async (url, options) => {
            request = { url: new URL(url), options };
            return response([{
                id: "margherita",
                category: "classicas",
                name: "Pizza Margherita",
                description: "Tomate e manjericão",
                image_path: "assets/pizza-margherita.jpg",
                price_cents: 4590,
                is_active: true,
                is_demo: true
            }]);
        }
    });

    assert.deepEqual(await service.getProducts(), [{
        id: "margherita",
        category: "classicas",
        name: "Pizza Margherita",
        description: "Tomate e manjericão",
        imageUrl: "assets/pizza-margherita.jpg",
        priceCents: 4590,
        isAvailable: true,
        isDemo: true
    }]);
    assert.equal(request.url.pathname, "/rest/v1/products");
    assert.equal(request.url.searchParams.get("is_active"), "eq.true");
    assert.equal(request.url.searchParams.get("is_demo"), "eq.true");
    assert.match(request.options.headers.apikey, /^header\./);
    assert.equal(request.options.method, "GET");
});

test("new publishable keys are sent as apikey only, never as bearer JWTs", async () => {
    let request;
    const service = createSupabaseService({
        url: "https://project.supabase.co",
        anonKey: "sb_publishable_example",
        fetchImpl: async (url, options) => {
            request = { url, options };
            return response([]);
        }
    });
    await service.getProducts();
    assert.equal(request.options.headers.apikey, "sb_publishable_example");
    assert.equal("Authorization" in request.options.headers, false);
});

test("createDemoOrder sends only product IDs and quantities to the database RPC", async () => {
    let request;
    const service = createSupabaseService({
        url: "https://project.supabase.co",
        anonKey: publicJwt,
        fetchImpl: async (url, options) => {
            request = { url: new URL(url), options };
            return response({
                orderNumber: "MAMA-DEMO-12345678",
                status: "demo",
                isDemo: true,
                items: [{ productId: "margherita", name: "Pizza Margherita", quantity: 2, unitPriceCents: 4590, subtotalCents: 9180 }],
                totalCents: 9180
            });
        }
    });

    const order = await service.createDemoOrder(new Map([["margherita", 2]]));
    assert.equal(request.url.pathname, "/rest/v1/rpc/create_demo_order");
    assert.deepEqual(JSON.parse(request.options.body), { p_items: [{ productId: "margherita", quantity: 2 }] });
    assert.equal(order.isRemote, true);
    assert.equal(order.totalCents, 9180);
    assert.equal(order.orderNumber, "MAMA-DEMO-12345678");
});

test("createDemoOrder rejects empty, malformed, or out-of-range carts before the network", async () => {
    let calls = 0;
    const service = createSupabaseService({
        url: "https://project.supabase.co",
        anonKey: publicJwt,
        fetchImpl: async () => { calls += 1; return response({}); }
    });
    await assert.rejects(service.createDemoOrder(new Map()), /vazio|empty/i);
    await assert.rejects(service.createDemoOrder(new Map([["margherita", 100]])), /quantidade|quantity/i);
    await assert.rejects(service.createDemoOrder([["margherita", 1]]), /carrinho|cart/i);
    assert.equal(calls, 0);
});

test("HTTP, network, and malformed RPC responses fail without fabricating a success", async () => {
    const makeService = (fetchImpl) => createSupabaseService({
        url: "https://project.supabase.co",
        anonKey: publicJwt,
        fetchImpl
    });
    await assert.rejects(makeService(async () => response({ message: "RPC denied" }, { ok: false, status: 403 })).createDemoOrder(new Map([["x", 1]])), /403|RPC denied/);
    await assert.rejects(makeService(async () => { throw new Error("offline"); }).getProducts(), /offline/);
    await assert.rejects(makeService(async () => response({ status: "demo" })).createDemoOrder(new Map([["x", 1]])), /pedido|order|inválido|invalid/i);
    await assert.rejects(makeService(async () => response({
        orderNumber: "MAMA-DEMO-12345678",
        status: "demo",
        isDemo: true,
        items: [{ productId: "x", name: "Pizza X", quantity: 1, unitPriceCents: 0, subtotalCents: 0 }],
        totalCents: 0
    })).createDemoOrder(new Map([["x", 1]])), /preço|subtotal|total|zero/i);
});

test("a lost RPC response warns that the order may already have been stored", async () => {
    const service = createSupabaseService({
        url: "https://project.supabase.co",
        anonKey: "sb_publishable_example",
        fetchImpl: async () => { throw new Error("offline"); }
    });
    await assert.rejects(service.createDemoOrder(new Map([["margherita", 1]])), /confirmação|pode ter sido gravado/i);
});
