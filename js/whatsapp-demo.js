const brazilPhonePattern = /^55[1-9]\d{9,10}$/;

const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
});

export function isLocalDemoHost(hostname) {
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(String(hostname).toLowerCase());
}

export function normalizeBrazilWhatsAppNumber(phone) {
    if (typeof phone !== "string" || !/^[+\d\s().-]+$/.test(phone.trim())) {
        throw new TypeError("Informe um número brasileiro válido com DDI 55, DDD e telefone.");
    }
    const digits = phone.replace(/\D/g, "");
    if (!brazilPhonePattern.test(digits)) {
        throw new TypeError("O número deve incluir DDI 55, DDD e telefone brasileiro.");
    }
    return digits;
}

function validateDemoOrder(order) {
    if (!order || typeof order !== "object" || order.isDemo !== true || order.status !== "demo") {
        throw new TypeError("O WhatsApp aceita somente pedido demonstrativo confirmado.");
    }
    if (typeof order.orderNumber !== "string" || !/^MAMA-DEMO-[A-Z0-9-]{8,40}$/i.test(order.orderNumber)) {
        throw new TypeError("O identificador do pedido demonstrativo é inválido.");
    }
    if (!Array.isArray(order.items) || order.items.length < 1 || order.items.length > 20) {
        throw new TypeError("O pedido demonstrativo precisa ter itens válidos.");
    }

    const items = order.items.map((item) => {
        const name = item?.name ?? item?.productName;
        if (typeof name !== "string" || !name.trim() || name.length > 120) {
            throw new TypeError("O pedido contém um nome de produto inválido.");
        }
        if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
            throw new TypeError("O pedido contém uma quantidade inválida.");
        }
        const { unitPriceCents, subtotalCents } = item;
        if (!Number.isSafeInteger(unitPriceCents) || unitPriceCents < 1
            || !Number.isSafeInteger(subtotalCents) || subtotalCents !== unitPriceCents * item.quantity) {
            throw new TypeError("O preço unitário ou subtotal demonstrativo é inconsistente.");
        }
        return { name: name.trim(), quantity: item.quantity, unitPriceCents, subtotalCents };
    });
    const totalCents = order.totalCents;
    if (!Number.isSafeInteger(totalCents) || totalCents < 1
        || items.reduce((sum, item) => sum + item.subtotalCents, 0) !== totalCents) {
        throw new TypeError("O total do pedido demonstrativo é inconsistente.");
    }
    return { orderNumber: order.orderNumber, items, totalCents };
}

export function createWhatsAppDemoLink(phone, order) {
    const phoneDigits = normalizeBrazilWhatsAppNumber(phone);
    const snapshot = validateDemoOrder(order);
    const lines = snapshot.items.map(({ name, quantity, unitPriceCents, subtotalCents }) =>
        `${quantity} x ${name} — ${currency.format(unitPriceCents / 100)} cada | subtotal ${currency.format(subtotalCents / 100)}`
    );
    const message = [
        "Pedido demonstrativo Mamamia",
        `Código: ${snapshot.orderNumber}`,
        "",
        ...lines,
        "",
        `Total demonstrativo: ${currency.format(snapshot.totalCents / 100)}`,
        "Este é somente um pedido fictício para teste; não é uma compra real."
    ].join("\n");

    return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}
