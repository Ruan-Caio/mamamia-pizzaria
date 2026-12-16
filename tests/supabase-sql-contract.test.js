import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../supabase/migrations/202612130001_demo_orders.sql", import.meta.url), "utf8");

test("migration creates demo catalog, order snapshots, checks, and RLS", () => {
    for (const table of ["products", "orders", "order_items"]) {
        assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}`, "i"));
        assert.match(sql, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, "i"));
    }
    assert.match(sql, /price_cents\s+bigint/i);
    assert.match(sql, /quantity\s+integer[\s\S]{0,200}CHECK[\s\S]{0,100}BETWEEN 1 AND 99/i);
    assert.match(sql, /INSERT INTO public\.products/i);
    for (const id of ["margherita", "pepperoni", "quatro-queijos", "calabresa", "frango-cogumelos", "vegetariana"]) {
        assert.match(sql, new RegExp(`\\('${id}',`));
    }
});

test("anonymous product reads are restricted to active demo rows and orders are not directly accessible", () => {
    assert.match(sql, /CREATE POLICY[^;]+ON public\.products[^;]+TO anon[^;]+is_active IS TRUE AND is_demo IS TRUE/i);
    assert.match(sql, /GRANT SELECT ON TABLE public\.products TO anon/i);
    assert.doesNotMatch(sql, /GRANT SELECT ON TABLE public\.products TO anon, authenticated/i);
    assert.match(sql, /REVOKE ALL ON TABLE public\.products, public\.orders, public\.order_items FROM PUBLIC, anon, authenticated/i);
    assert.doesNotMatch(sql, /GRANT\s+SELECT[^;]+ON\s+TABLE\s+public\.(orders|order_items)[^;]+TO\s+(PUBLIC|anon|authenticated)/i);
});

test("RPC is a definer function with an empty search path and least-privilege execute grant", () => {
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.create_demo_order\(p_items jsonb\)[\s\S]{0,500}SECURITY DEFINER[\s\S]{0,150}SET search_path = ''/i);
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.create_demo_order\(jsonb\) FROM PUBLIC, anon, authenticated/i);
    assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.create_demo_order\(jsonb\) TO anon;/i);
    assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\.create_demo_order\(jsonb\) TO anon, authenticated/i);
    assert.match(sql, /FOR UPDATE|FOR SHARE/i);
});

test("RPC derives all prices and totals from the database and rejects forged price fields", () => {
    const rpc = sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION public.create_demo_order"));
    assert.match(rpc, /FROM public\.products[\s\S]+is_active[\s\S]+is_demo/i);
    assert.match(rpc, /price_cents[\s\S]{0,100}\*\s*v_quantity|v_product\.price_cents\s*\*\s*v_quantity/i);
    assert.match(rpc, /jsonb_object_keys[\s\S]{0,150}productId[\s\S]{0,100}quantity/i);
    assert.doesNotMatch(rpc.slice(0, rpc.indexOf("AS $$")), /p_price|p_total|p_subtotal/i);
});
