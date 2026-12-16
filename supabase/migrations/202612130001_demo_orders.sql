-- Mamamia: catalog and orders are fictional demonstration data.
-- Run once in the Supabase SQL Editor as project owner/postgres.

CREATE TABLE IF NOT EXISTS public.products (
    id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,80}$'),
    category text NOT NULL CHECK (category IN ('classicas', 'especiais')),
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
    description text NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 500),
    image_path text NOT NULL CHECK (image_path ~ '^assets/[A-Za-z0-9._/-]+$' AND position('..' IN image_path) = 0),
    price_cents bigint NOT NULL CHECK (price_cents BETWEEN 1 AND 10000000),
    is_active boolean NOT NULL DEFAULT true,
    is_demo boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.orders (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    order_number text NOT NULL UNIQUE DEFAULT ('MAMA-DEMO-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 12))),
    status text NOT NULL DEFAULT 'demo' CHECK (status = 'demo'),
    is_demo boolean NOT NULL DEFAULT true CHECK (is_demo),
    total_cents bigint NOT NULL CHECK (total_cents > 0),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.order_items (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id text NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    product_name text NOT NULL,
    unit_price_cents bigint NOT NULL CHECK (unit_price_cents > 0),
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    subtotal_cents bigint NOT NULL CHECK (subtotal_cents = unit_price_cents * quantity),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    UNIQUE (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS orders_created_at_idx ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items (order_id);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS products_public_demo_read ON public.products;
CREATE POLICY products_public_demo_read
    ON public.products
    FOR SELECT
    TO anon
    USING (is_active IS TRUE AND is_demo IS TRUE);

-- Explicitly erase inherited/default grants; RLS then adds a second boundary.
REVOKE ALL ON TABLE public.products, public.orders, public.order_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.products TO anon;
REVOKE ALL ON SEQUENCE public.order_items_id_seq FROM PUBLIC, anon, authenticated;

INSERT INTO public.products (
    id, category, name, description, image_path, price_cents, is_active, is_demo
) VALUES
    ('margherita', 'classicas', 'Pizza Margherita', 'Massa fina, molho de tomate, mussarela e manjericão fresco.', 'assets/pizza-margherita.jpg', 4590, true, true),
    ('pepperoni', 'classicas', 'Pizza Pepperoni', 'Massa fina, molho de tomate, mussarela e pepperoni.', 'assets/pizza-pepperoni.jpg', 5290, true, true),
    ('quatro-queijos', 'especiais', 'Pizza Quatro Queijos', 'Massa fina, molho de tomate, mussarela, gorgonzola, parmesão e provolone.', 'assets/pizza-quatro-queijos.jpg', 5690, true, true),
    ('calabresa', 'classicas', 'Pizza Calabresa', 'Molho de tomate, mussarela e calabresa fatiada.', 'assets/pizza-calabresa.jpg', 4990, true, true),
    ('frango-cogumelos', 'especiais', 'Frango & Cogumelos', 'Frango temperado, cogumelos, pimentões e mussarela.', 'assets/pizza-frango-cogumelos.jpg', 5490, true, true),
    ('vegetariana', 'classicas', 'Pizza da Horta', 'Milho, azeitonas, abobrinha, pimentões e cebola sobre mussarela.', 'assets/pizza-vegetariana.jpg', 4790, true, true)
ON CONFLICT (id) DO UPDATE SET
    category = EXCLUDED.category,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    image_path = EXCLUDED.image_path,
    price_cents = EXCLUDED.price_cents,
    is_active = EXCLUDED.is_active,
    is_demo = EXCLUDED.is_demo,
    updated_at = pg_catalog.now();

CREATE OR REPLACE FUNCTION public.create_demo_order(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_input jsonb;
    v_line jsonb;
    v_product record;
    v_product_id text;
    v_quantity_text text;
    v_quantity integer;
    v_subtotal bigint;
    v_total bigint := 0;
    v_seen_ids text[] := ARRAY[]::text[];
    v_lines jsonb := '[]'::jsonb;
    v_order_id uuid;
    v_order_number text;
BEGIN
    IF pg_catalog.jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Pedido demonstrativo inválido.' USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.jsonb_array_length(p_items) < 1
       OR pg_catalog.jsonb_array_length(p_items) > 20 THEN
        RAISE EXCEPTION 'Pedido demonstrativo inválido.' USING ERRCODE = '22023';
    END IF;

    FOR v_input IN SELECT value FROM pg_catalog.jsonb_array_elements(p_items) AS item(value)
    LOOP
        IF pg_catalog.jsonb_typeof(v_input) IS DISTINCT FROM 'object'
           OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(v_input)) <> 2
           OR NOT (v_input ? 'productId')
           OR NOT (v_input ? 'quantity')
           OR pg_catalog.jsonb_typeof(v_input -> 'productId') IS DISTINCT FROM 'string'
           OR pg_catalog.jsonb_typeof(v_input -> 'quantity') IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Cada item deve conter somente productId e quantity.' USING ERRCODE = '22023';
        END IF;

        v_product_id := v_input ->> 'productId';
        v_quantity_text := v_input ->> 'quantity';
        IF v_product_id IS NULL OR length(btrim(v_product_id)) NOT BETWEEN 1 AND 80 THEN
            RAISE EXCEPTION 'Identificador de produto inválido.' USING ERRCODE = '22023';
        END IF;
        IF v_quantity_text !~ '^[1-9][0-9]?$' THEN
            RAISE EXCEPTION 'A quantidade deve ser um inteiro entre 1 e 99.' USING ERRCODE = '22023';
        END IF;
        v_quantity := v_quantity_text::integer;

        IF v_product_id = ANY(v_seen_ids) THEN
            RAISE EXCEPTION 'O produto não pode aparecer mais de uma vez.' USING ERRCODE = '22023';
        END IF;
        v_seen_ids := pg_catalog.array_append(v_seen_ids, v_product_id);

        SELECT p.id, p.name, p.price_cents
        INTO v_product
        FROM public.products AS p
        WHERE p.id = v_product_id
          AND p.is_active IS TRUE
          AND p.is_demo IS TRUE
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Produto inexistente ou indisponível para demonstração.' USING ERRCODE = '22023';
        END IF;

        v_subtotal := v_product.price_cents * v_quantity;
        v_total := v_total + v_subtotal;
        v_lines := v_lines || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
            'productId', v_product.id,
            'name', v_product.name,
            'unitPriceCents', v_product.price_cents,
            'quantity', v_quantity,
            'subtotalCents', v_subtotal
        ));
    END LOOP;

    IF v_total <= 0 THEN
        RAISE EXCEPTION 'O total demonstrativo precisa ser positivo.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.orders (status, is_demo, total_cents)
    VALUES ('demo', true, v_total)
    RETURNING id, order_number INTO v_order_id, v_order_number;

    FOR v_line IN SELECT value FROM pg_catalog.jsonb_array_elements(v_lines) AS line(value)
    LOOP
        INSERT INTO public.order_items (
            order_id, product_id, product_name, unit_price_cents, quantity, subtotal_cents
        ) VALUES (
            v_order_id,
            v_line ->> 'productId',
            v_line ->> 'name',
            (v_line ->> 'unitPriceCents')::bigint,
            (v_line ->> 'quantity')::integer,
            (v_line ->> 'subtotalCents')::bigint
        );
    END LOOP;

    RETURN pg_catalog.jsonb_build_object(
        'orderNumber', v_order_number,
        'status', 'demo',
        'isDemo', true,
        'items', v_lines,
        'totalCents', v_total
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_demo_order(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_demo_order(jsonb) TO anon;

COMMENT ON FUNCTION public.create_demo_order(jsonb) IS
    'Stores a fictional order using server-side product validation and price calculation; no personal data is accepted.';
