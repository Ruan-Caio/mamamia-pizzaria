-- Mamamia: fictional combo catalog entries for the existing demo order flow.
-- Run once in the Supabase SQL Editor as project owner/postgres.

ALTER TABLE public.products
    DROP CONSTRAINT IF EXISTS products_category_check;

ALTER TABLE public.products
    ADD CONSTRAINT products_category_check
    CHECK (category IN ('classicas', 'especiais', 'combos'));

INSERT INTO public.products (
    id, category, name, description, image_path, price_cents, is_active, is_demo
) VALUES
    ('combo-solo', 'combos', 'Combo Solo — Margherita + lata', 'Pizza Margherita individual com refrigerante em lata.', 'assets/pizza-margherita.jpg', 5290, true, true),
    ('combo-dupla', 'combos', 'Combo a Dois — Pepperoni + Margherita + 1,5 L', 'Pizza Pepperoni, Pizza Margherita e refrigerante de 1,5 L.', 'assets/pizza-pepperoni.jpg', 10490, true, true),
    ('combo-familia', 'combos', 'Combo Família — Calabresa + Quatro Queijos + 2 L', 'Pizza Calabresa, Pizza Quatro Queijos e refrigerante de 2 L.', 'assets/pizza-quatro-queijos.jpg', 11490, true, true)
ON CONFLICT (id) DO UPDATE SET
    category = EXCLUDED.category,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    image_path = EXCLUDED.image_path,
    price_cents = EXCLUDED.price_cents,
    is_active = EXCLUDED.is_active,
    is_demo = EXCLUDED.is_demo,
    updated_at = pg_catalog.now();
