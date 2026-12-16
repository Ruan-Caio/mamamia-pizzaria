import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const appSource = await readFile(new URL("../js/app.js", import.meta.url), "utf8");
const originalScript = await readFile(new URL("../script.js", import.meta.url));

test("page loads one ES module and leaves the original script file unloaded", () => {
    assert.match(html, /<script\s+type="module"\s+src="js\/app\.js"><\/script>/i);
    assert.doesNotMatch(html, /<script[^>]+src="script\.js"/i);
});

test("page retains the catalog, filters, cart hooks, and visible demo notice", () => {
    for (const id of ["lista-pizzas", "cart-panel", "cart-count", "cart-items", "cart-item-template"]) {
        assert.match(html, new RegExp(`id="${id}"`));
    }
    assert.match(html, /Cardápio demonstrativo — preços fictícios, sem validade comercial\./i);
    assert.match(html, /id="catalog-status"[^>]*aria-live="polite"/i);
    assert.match(html, /data-filter="classicas"/i);
    assert.match(html, /data-filter="especiais"/i);
});

test("page IDs are unique and cart controls retain their accessible hooks", () => {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);

    assert.equal(new Set(ids).size, ids.length);
    for (const attribute of ["data-cart-open", "data-cart-close", "data-cart-clear", "data-checkout", "data-quantity-decrease", "data-quantity-increase", "data-cart-remove"]) {
        assert.match(html, new RegExp(attribute));
    }
});

test("page defines accessible product and demo-order templates", () => {
    assert.match(html, /<template[^>]+id="pizza-template"/i);
    assert.match(html, /data-product-name/);
    assert.match(html, /data-product-price/);
    assert.match(html, /data-product-availability/);
    assert.match(html, /data-cart-item-subtotal/);
    assert.match(html, /data-cart-clear/);
    assert.match(html, /data-checkout/);
    assert.match(html, /id="demo-order-dialog"/);
    assert.match(html, /id="demo-order-number"/);
    assert.match(html, /id="cart-status"[^>]*role="status"/i);
});

test("app selects a configured data service and exposes only an explicit WhatsApp link", () => {
    assert.match(appSource, /selectDataService\(supabaseConfig/);
    assert.match(appSource, /createSupabaseService/);
    assert.match(appSource, /serviceSelection\.service\.getProducts/);
    assert.match(appSource, /serviceSelection\.service\.createDemoOrder/);
    assert.match(appSource, /createWhatsAppDemoLink/);
    assert.doesNotMatch(appSource, /window\.open\s*\(/i);
    assert.doesNotMatch(appSource, /innerHTML\s*=/);
    assert.match(html, /id="service-mode-status"[^>]*aria-live="polite"/i);
    assert.match(html, /id="demo-order-message"/);
    assert.match(html, /id="whatsapp-demo-link"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*hidden/i);
    assert.match(html, /id="whatsapp-demo-instructions"/);
    assert.match(html, /id="whatsapp-demo-number"[^>]*type="tel"/i);
    assert.match(html, /for="whatsapp-demo-number">Número de destino da pizzaria/i);
    assert.doesNotMatch(html, /Seu WhatsApp com DDI/i);
    assert.match(html, /data-whatsapp-demo-prepare/);
    assert.match(appSource, /isLocalDemoHost\(window\.location\.hostname\)/);
});

test("public client config contains no private key material", async () => {
    const config = await readFile(new URL("../js/supabase-config.js", import.meta.url), "utf8");
    const { supabaseConfig } = await import("../js/supabase-config.js");
    assert.match(config, /url:\s*["']/);
    assert.match(config, /anonKey:\s*["']/);
    assert.equal(typeof supabaseConfig.url, "string");
    assert.equal(typeof supabaseConfig.anonKey, "string");
    const empty = !supabaseConfig.url && !supabaseConfig.anonKey;
    const configured = supabaseConfig.url.startsWith("https://")
        && (supabaseConfig.anonKey.startsWith("sb_publishable_") || supabaseConfig.anonKey.startsWith("eyJ"));
    assert.ok(empty || configured, "config deve estar vazia ou usar URL HTTPS e chave pública suportada");
    assert.equal(/^sb_secret_|service_role/i.test(supabaseConfig.anonKey), false, "config não pode conter chave privada");
    assert.doesNotMatch(config, /whatsappDemoNumber/);
});

test("the original script.js remains byte-for-byte unchanged", () => {
    const hash = createHash("sha256").update(originalScript).digest("hex").toUpperCase();
    assert.equal(hash, "44CD2D4B9E354B469FE74CF20CA8CF1D9DD19A6C64E4CE5207C0C7C72845F8D8");
});
