import { validateCatalog } from "../catalog.js";
import { MAX_CART_QUANTITY } from "../cart.js";
import { createDataService } from "./data-service.js";

const PRODUCT_FIELDS = [
    "id",
    "category",
    "name",
    "description",
    "image_path",
    "price_cents",
    "is_active",
    "is_demo"
].join(",");

function assertPublicKey(key) {
    if (typeof key !== "string" || !key.trim()) {
        throw new TypeError("Informe uma chave anon ou publishable pública do Supabase.");
    }
    if (key.startsWith("sb_secret_")) {
        throw new TypeError("A chave sb_secret_ é privada e não pode ser usada no navegador.");
    }
    if (key.startsWith("sb_publishable_")) return "publishable";

    const payload = key.split(".")[1];
    if (!payload) throw new TypeError("Use uma chave anon ou publishable pública do Supabase.");
    try {
        const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
        const decoded = globalThis.atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
        const claims = JSON.parse(decoded);
        if (claims.role !== "anon") throw new Error("wrong role");
        return "legacy-anon";
    } catch {
        throw new TypeError("Use somente a chave anon ou publishable pública; chaves privadas são proibidas no navegador.");
    }
}

function normalizeBaseUrl(value) {
    let parsed;
    try {
        parsed = new URL(value);
    } catch {
        throw new TypeError("A URL do projeto Supabase é inválida.");
    }
    const isLocal = ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if ((parsed.protocol !== "https:" && !(isLocal && parsed.protocol === "http:")) || parsed.username || parsed.password || parsed.search || parsed.hash) {
        throw new TypeError("Use a URL HTTPS do projeto Supabase, sem credenciais ou parâmetros.");
    }
    return parsed.href.replace(/\/+$/, "");
}

function requireSafeInteger(value, field) {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new TypeError(`A resposta do Supabase contém ${field} inválido.`);
    }
    return value;
}

function normalizeOrder(value) {
    if (!value || typeof value !== "object" || Array.isArray(value) || value.status !== "demo" || value.isDemo !== true) {
        throw new TypeError("O Supabase não retornou um pedido demonstrativo válido.");
    }
    if (typeof value.orderNumber !== "string" || !/^MAMA-DEMO-[A-Z0-9-]{8,40}$/i.test(value.orderNumber)) {
        throw new TypeError("O Supabase retornou um identificador de pedido inválido.");
    }
    if (!Array.isArray(value.items) || value.items.length < 1 || value.items.length > 20) {
        throw new TypeError("O Supabase retornou itens de pedido inválidos.");
    }
    const items = value.items.map((item) => {
        if (!item || typeof item.productId !== "string" || typeof item.name !== "string" || !item.name.trim()) {
            throw new TypeError("O Supabase retornou um item de pedido inválido.");
        }
        if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_CART_QUANTITY) {
            throw new TypeError("O Supabase retornou uma quantidade inválida.");
        }
        const unitPriceCents = requireSafeInteger(item.unitPriceCents, "preço unitário");
        const subtotalCents = requireSafeInteger(item.subtotalCents, "subtotal");
        if (unitPriceCents === 0 || subtotalCents === 0) {
            throw new TypeError("O Supabase retornou um preço ou subtotal zerado.");
        }
        if (unitPriceCents * item.quantity !== subtotalCents) {
            throw new TypeError("O Supabase retornou um subtotal inconsistente.");
        }
        return { ...item, unitPriceCents, subtotalCents };
    });
    const totalCents = requireSafeInteger(value.totalCents, "total");
    if (totalCents === 0) throw new TypeError("O Supabase retornou um total zerado.");
    if (items.reduce((sum, item) => sum + item.subtotalCents, 0) !== totalCents) {
        throw new TypeError("O Supabase retornou um total inconsistente.");
    }

    return { ...value, items, totalCents, isRemote: true };
}

export function createSupabaseService({ url, anonKey, fetchImpl = globalThis.fetch }) {
    const baseUrl = normalizeBaseUrl(url);
    const keyType = assertPublicKey(anonKey);
    if (typeof fetchImpl !== "function") throw new TypeError("A API fetch não está disponível.");

    async function request(path, { method = "GET", body } = {}) {
        const headers = {
            apikey: anonKey,
            Accept: "application/json"
        };
        if (keyType === "legacy-anon") headers.Authorization = `Bearer ${anonKey}`;
        const options = { method, headers };
        if (body !== undefined) {
            headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(body);
        }

        let result;
        try {
            result = await fetchImpl(`${baseUrl}${path}`, options);
        } catch (error) {
            throw new Error(`Não foi possível conectar ao Supabase: ${error.message || "falha de rede"}`);
        }

        const payload = await result.json().catch(() => null);
        if (!result.ok) {
            const detail = typeof payload?.message === "string" ? ` ${payload.message}` : "";
            throw new Error(`Supabase respondeu HTTP ${result.status}.${detail}`);
        }
        return payload;
    }

    return createDataService({
        async getProducts() {
            const query = new URLSearchParams({
                select: PRODUCT_FIELDS,
                is_active: "eq.true",
                is_demo: "eq.true",
                order: "name.asc"
            });
            const rows = await request(`/rest/v1/products?${query}`);
            if (!Array.isArray(rows)) throw new TypeError("O Supabase não retornou uma lista de produtos válida.");
            const products = rows.map((row) => ({
                id: row.id,
                category: row.category,
                name: row.name,
                description: row.description,
                imageUrl: row.image_path,
                priceCents: row.price_cents,
                isAvailable: row.is_active,
                isDemo: row.is_demo
            }));
            if (products.some((product) => !product.isAvailable || !product.isDemo)) {
                throw new TypeError("O Supabase retornou produtos fora do catálogo demonstrativo.");
            }
            return validateCatalog(products);
        },

        async createDemoOrder(cart) {
            if (!(cart instanceof Map) || cart.size === 0) {
                throw new TypeError("O carrinho está vazio ou inválido.");
            }
            if (cart.size > 20) throw new RangeError("O pedido excede o limite de itens permitido.");
            const p_items = [...cart].map(([productId, quantity]) => {
                if (typeof productId !== "string" || !productId.trim()) {
                    throw new TypeError("O pedido contém um produto inválido.");
                }
                if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) {
                    throw new RangeError(`A quantidade de ${productId} deve ficar entre 1 e ${MAX_CART_QUANTITY}.`);
                }
                return { productId, quantity };
            });
            let result;
            try {
                result = await request("/rest/v1/rpc/create_demo_order", {
                    method: "POST",
                    body: { p_items }
                });
            } catch (error) {
                if (/Não foi possível conectar|HTTP 5\d{2}/i.test(error.message)) {
                    throw new Error(`O Supabase não confirmou a resposta; o pedido pode ter sido gravado. Confira a tabela orders antes de tentar novamente. ${error.message}`);
                }
                throw error;
            }
            return normalizeOrder(result);
        }
    });
}
