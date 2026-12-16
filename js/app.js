import { filterProducts, validateCatalog } from "./catalog.js";
import {
    addItem,
    clearCart,
    MAX_CART_QUANTITY,
    removeItem,
    setQuantity,
    summarizeCart
} from "./cart.js";
import { clearStoredCart, readCart, writeCart } from "./storage.js";
import { demoService } from "./services/demo-service.js";
import { selectDataService } from "./services/select-data-service.js";
import { createSupabaseService } from "./services/supabase-service.js";
import { loadSupabaseConfig } from "./supabase-config.js";
import { createWhatsAppDemoLink, isLocalDemoHost } from "./whatsapp-demo.js";

const menu = document.querySelector(".menu");
const menuToggle = document.querySelector(".menu-toggle");
const pizzaList = document.querySelector("#lista-pizzas");
const pizzaTemplate = document.querySelector("#pizza-template");
const catalogStatus = document.querySelector("#catalog-status");
const serviceModeStatus = document.querySelector("#service-mode-status");
const filterStatus = document.querySelector("#filter-status");
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const cartDialog = document.querySelector("#cart-panel");
const cartOpenButton = document.querySelector("[data-cart-open]");
const cartCloseButton = document.querySelector("[data-cart-close]");
const cartCount = document.querySelector("#cart-count");
const cartEmptyMessage = document.querySelector("#cart-empty");
const cartItemsList = document.querySelector("#cart-items");
const cartItemTemplate = document.querySelector("#cart-item-template");
const cartSummary = document.querySelector("#cart-summary");
const cartTotal = document.querySelector("#cart-subtotal");
const cartClearButton = document.querySelector("[data-cart-clear]");
const checkoutButton = document.querySelector("[data-checkout]");
const checkoutStatus = document.querySelector("#cart-checkout-status");
const cartStatus = document.querySelector("#cart-status");
const demoOrderDialog = document.querySelector("#demo-order-dialog");
const demoOrderNumber = document.querySelector("#demo-order-number");
const demoOrderMessage = document.querySelector("#demo-order-message");
const whatsAppDemoInstructions = document.querySelector("#whatsapp-demo-instructions");
const whatsAppDemoForm = document.querySelector("#whatsapp-demo-form");
const whatsAppDemoNumber = document.querySelector("#whatsapp-demo-number");
const whatsAppDemoPrepareButton = document.querySelector("[data-whatsapp-demo-prepare]");
const whatsAppDemoLink = document.querySelector("#whatsapp-demo-link");
const demoOrderCloseButton = document.querySelector("[data-demo-order-close]");

let serviceSelection;
const supabaseConfig = await loadSupabaseConfig();
try {
    serviceSelection = selectDataService(supabaseConfig, {
        demoService,
        createSupabase: createSupabaseService
    });
} catch (error) {
    serviceSelection = {
        service: demoService,
        mode: "local",
        notice: `${error.message} O site está usando o modo local. Corrija js/supabase-config.local.js para ativar a integração.`
    };
}

const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
});

let products = [];
let cart = new Map();
let activeFilter = "all";
let storage = null;
let storageWarning = "";
let creatingOrder = false;
let confirmedRemoteDemoOrder = null;

try {
    storage = window.localStorage;
} catch {
    storageWarning = "O navegador bloqueou o armazenamento; o carrinho ficará apenas nesta página.";
}

function formatPrice(priceCents) {
    return currency.format(priceCents / 100);
}

function hideWhatsAppDemoAction() {
    confirmedRemoteDemoOrder = null;
    whatsAppDemoForm.hidden = true;
    whatsAppDemoNumber.value = "";
    whatsAppDemoLink.hidden = true;
    whatsAppDemoLink.setAttribute("href", "https://wa.me/");
    whatsAppDemoInstructions.hidden = true;
    whatsAppDemoInstructions.textContent = "";
}

function prepareWhatsAppDemoAction(order) {
    hideWhatsAppDemoAction();
    if (!order.isRemote) return;

    whatsAppDemoInstructions.hidden = false;
    if (!isLocalDemoHost(window.location.hostname)) {
        whatsAppDemoInstructions.textContent = "O teste temporário do WhatsApp fica disponível somente em localhost.";
        return;
    }

    confirmedRemoteDemoOrder = order;
    whatsAppDemoForm.hidden = false;
    whatsAppDemoInstructions.textContent = "Digite o número da pizzaria que receberá este pedido. Não é necessário informar o telefone de quem está pedindo. O número fica somente nesta página e não é enviado ao banco.";
}

function getCategoryLabel(product) {
    if (product.category === "combos") return "Combo";
    if (product.id === "vegetariana") return "Vegetariana";
    if (product.category === "especiais" && product.id === "quatro-queijos") return "Receita especial";
    return product.category === "especiais" ? "Especial" : "Clássica";
}

function getLayoutClass(productId) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(productId) ? `pizza--${productId}` : "";
}

function createPizzaCard(product, index) {
    const card = pizzaTemplate.content.firstElementChild.cloneNode(true);
    const layoutClass = getLayoutClass(product.id);
    card.dataset.productId = product.id;
    card.dataset.category = product.category;
    if (layoutClass) card.classList.add(layoutClass);

    const image = card.querySelector("[data-product-image]");
    image.src = product.imageUrl;
    image.alt = `${product.name}: ${product.description}`;
    image.addEventListener("error", () => {
        image.classList.add("image-unavailable");
        image.alt = `Imagem indisponível para ${product.name}`;
    }, { once: true });

    card.querySelector("[data-product-index]").textContent = String(index + 1).padStart(2, "0");
    card.querySelector("[data-product-category-label]").textContent = getCategoryLabel(product);
    card.querySelector("[data-product-name]").textContent = product.name;
    card.querySelector("[data-product-description]").textContent = product.description;
    card.querySelector("[data-product-price]").textContent = formatPrice(product.priceCents);

    const availabilityMessage = card.querySelector("[data-product-availability]");
    const addButton = card.querySelector("[data-add-to-cart]");
    addButton.dataset.addToCart = product.id;
    addButton.disabled = !product.isAvailable;
    addButton.setAttribute("aria-label", product.isAvailable
        ? `Adicionar ${product.name} ao pedido`
        : `${product.name} indisponível`);

    if (!product.isAvailable) {
        availabilityMessage.hidden = false;
        availabilityMessage.textContent = "Indisponível no momento";
        card.querySelector("[data-add-label]").textContent = "Indisponível";
        card.querySelector("[data-add-icon]").hidden = true;
    }

    return card;
}

function renderCatalog() {
    const fragment = document.createDocumentFragment();
    products.forEach((product, index) => fragment.append(createPizzaCard(product, index)));
    pizzaList.replaceChildren(fragment);
    pizzaList.setAttribute("aria-busy", "false");
    catalogStatus.setAttribute("aria-busy", "false");
    catalogStatus.textContent = `Cardápio demonstrativo carregado: ${products.length} itens.`;
    applyFilter(activeFilter, false);
}

function applyFilter(category, announce = true) {
    activeFilter = category;
    const visibleIds = new Set(filterProducts(products, category).map(({ id }) => id));

    pizzaList.querySelectorAll("[data-product-id]").forEach((card) => {
        card.hidden = !visibleIds.has(card.dataset.productId);
    });

    filterButtons.forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.filter === category));
    });

    if (announce) {
        const count = visibleIds.size;
        const categoryLabel = filterButtons.find((button) => button.dataset.filter === category)?.textContent.trim();
        filterStatus.textContent = category === "all"
            ? `Mostrando todos os ${count} itens do cardápio.`
            : `Mostrando ${count} ${count === 1 ? "item" : "itens"} da categoria ${categoryLabel ?? category}.`;
    }
}

function getCartSummary() {
    try {
        return summarizeCart(cart, products);
    } catch {
        cart = new Map();
        storageWarning = "O carrinho continha um item inválido e foi limpo.";
        writeCart(storage, cart);
        return summarizeCart(cart, products);
    }
}

function persistCart() {
    if (writeCart(storage, cart)) {
        storageWarning = "";
    } else {
        storageWarning = "O navegador não salvou o carrinho; ele será apagado ao fechar esta página.";
    }
}

function updateCartStatus(message = "") {
    cartStatus.textContent = [message, storageWarning].filter(Boolean).join(" ");
}

function renderCart({ announce = "" } = {}) {
    const summary = getCartSummary();
    const fragment = document.createDocumentFragment();

    summary.items.forEach(({ product, quantity, unitPriceCents, subtotalCents }) => {
        const row = cartItemTemplate.content.firstElementChild.cloneNode(true);
        row.dataset.cartLine = "";
        row.dataset.productId = product.id;
        row.querySelector("[data-cart-item-name]").textContent = product.name;
        row.querySelector("[data-cart-item-price]").textContent = `${formatPrice(unitPriceCents)} cada`;
        row.querySelector("[data-cart-item-subtotal]").textContent = `Subtotal: ${formatPrice(subtotalCents)}`;

        const quantityOutput = row.querySelector("[data-cart-item-quantity]");
        quantityOutput.value = String(quantity);
        quantityOutput.textContent = String(quantity);
        row.querySelector(".cart-item-quantity").setAttribute("aria-label", `Quantidade de ${product.name}`);
        row.querySelector("[data-quantity-decrease]").setAttribute("aria-label", `Diminuir quantidade de ${product.name}`);
        row.querySelector("[data-quantity-increase]").setAttribute("aria-label", `Aumentar quantidade de ${product.name}`);
        row.querySelector("[data-cart-remove]").setAttribute("aria-label", `Remover ${product.name} do pedido`);
        row.querySelector("[data-quantity-increase]").disabled = quantity >= MAX_CART_QUANTITY;
        fragment.append(row);
    });

    cartItemsList.replaceChildren(fragment);
    cartEmptyMessage.hidden = summary.itemCount > 0;
    cartSummary.hidden = summary.itemCount === 0;
    cartTotal.value = formatPrice(summary.totalCents);
    cartTotal.textContent = formatPrice(summary.totalCents);
    cartCount.textContent = String(summary.itemCount);
    cartOpenButton.setAttribute("aria-label", `Abrir seu pedido, ${summary.itemCount} ${summary.itemCount === 1 ? "item" : "itens"}`);
    cartClearButton.disabled = summary.itemCount === 0;
    checkoutButton.disabled = summary.itemCount === 0 || creatingOrder;

    pizzaList.querySelectorAll("[data-add-to-cart]").forEach((button) => {
        const product = products.find(({ id }) => id === button.dataset.addToCart);
        if (!product) return;
        const atLimit = (cart.get(button.dataset.addToCart) ?? 0) >= MAX_CART_QUANTITY;
        const addLabel = button.querySelector("[data-add-label]");
        const addIcon = button.querySelector("[data-add-icon]");
        button.disabled = !product.isAvailable || atLimit;

        if (!product.isAvailable) {
            addLabel.textContent = "Indisponível";
            addIcon.hidden = true;
            button.setAttribute("aria-label", `${product.name} indisponível`);
        } else if (atLimit) {
            addLabel.textContent = "Limite no carrinho";
            addIcon.hidden = true;
            button.setAttribute("aria-label", `Limite de ${MAX_CART_QUANTITY} unidades de ${product.name} atingido`);
        } else {
            addLabel.textContent = "Adicionar ao pedido";
            addIcon.hidden = false;
            button.setAttribute("aria-label", `Adicionar ${product.name} ao pedido`);
        }
    });
    checkoutStatus.textContent = summary.itemCount === 0
        ? ""
        : "Pedido de demonstração: nenhum pagamento ou envio real será realizado.";
    updateCartStatus(announce);
}

function restoreCartActionFocus(productId, selector) {
    const row = [...cartItemsList.querySelectorAll("[data-cart-line]")]
        .find((item) => item.dataset.productId === productId);
    const requestedControl = row?.querySelector(selector);
    const fallbackControl = cartItemsList.querySelector("[data-quantity-decrease]") ?? cartCloseButton;
    (requestedControl ?? fallbackControl).focus();
}

function closeMobileMenu() {
    menu.classList.remove("active");
    menuToggle.setAttribute("aria-expanded", "false");
}

menuToggle.addEventListener("click", () => {
    const isOpen = menu.classList.toggle("active");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
});

menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMobileMenu));

filterButtons.forEach((button) => {
    button.addEventListener("click", () => applyFilter(button.dataset.filter));
});

pizzaList.addEventListener("click", (event) => {
    const addButton = event.target.closest("[data-add-to-cart]");
    if (!addButton || addButton.disabled) return;

    try {
        const product = products.find(({ id }) => id === addButton.dataset.addToCart);
        cart = addItem(cart, addButton.dataset.addToCart, products);
        persistCart();
        renderCart({ announce: `${product.name} adicionada ao pedido.` });
    } catch (error) {
        updateCartStatus(error.message || "Não foi possível adicionar esta pizza.");
    }
});

cartOpenButton.addEventListener("click", () => {
    if (!cartDialog.open) cartDialog.showModal();
    cartOpenButton.setAttribute("aria-expanded", "true");
});

function closeCartDialog() {
    if (cartDialog.open) cartDialog.close();
    cartOpenButton.setAttribute("aria-expanded", "false");
}

cartCloseButton.addEventListener("click", closeCartDialog);
cartDialog.addEventListener("close", () => cartOpenButton.setAttribute("aria-expanded", "false"));
cartDialog.addEventListener("click", (event) => {
    if (event.target === cartDialog) closeCartDialog();
});

cartItemsList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const row = button.closest("[data-cart-line]");
    if (!row) return;

    const productId = row.dataset.productId;
    const product = products.find(({ id }) => id === productId);
    const quantity = cart.get(productId);
    if (!product || !quantity) return;

    try {
        if (button.matches("[data-quantity-increase]")) {
            cart = addItem(cart, productId, products);
            persistCart();
            renderCart({ announce: `Quantidade de ${product.name} aumentada.` });
            restoreCartActionFocus(productId, "[data-quantity-increase]");
        } else if (button.matches("[data-quantity-decrease]")) {
            cart = setQuantity(cart, productId, quantity - 1);
            persistCart();
            renderCart({ announce: quantity === 1 ? `${product.name} removida do pedido.` : `Quantidade de ${product.name} reduzida.` });
            restoreCartActionFocus(productId, "[data-quantity-decrease]");
        } else if (button.matches("[data-cart-remove]")) {
            cart = removeItem(cart, productId);
            persistCart();
            renderCart({ announce: `${product.name} removida do pedido.` });
            restoreCartActionFocus(productId, "[data-cart-remove]");
        }
    } catch (error) {
        updateCartStatus(error.message || "Não foi possível atualizar o carrinho.");
    }
});

cartClearButton.addEventListener("click", () => {
    if (cart.size === 0) return;
    cart = clearCart(cart);
    const wasCleared = clearStoredCart(storage);
    storageWarning = wasCleared ? "" : "O navegador não conseguiu apagar o carrinho salvo.";
    renderCart({ announce: "Carrinho limpo." });
    cartCloseButton.focus();
});

checkoutButton.addEventListener("click", async () => {
    if (creatingOrder || cart.size === 0) return;

    hideWhatsAppDemoAction();
    creatingOrder = true;
    checkoutButton.disabled = true;
    checkoutButton.textContent = "Preparando demonstração…";
    checkoutStatus.textContent = serviceSelection.mode === "supabase"
        ? "Enviando os itens para validação e gravação demonstrativa no Supabase."
        : "Gerando um pedido de teste local.";

    try {
        const order = await serviceSelection.service.createDemoOrder(cart);
        if (!order.isDemo || order.status !== "demo" || Boolean(order.isRemote) !== (serviceSelection.mode === "supabase")) {
            throw new Error("O serviço não retornou um resultado demonstrativo válido.");
        }

        cart = clearCart(cart);
        const wasCleared = clearStoredCart(storage);
        storageWarning = wasCleared ? "" : "O pedido de teste foi concluído, mas o navegador não conseguiu limpar o carrinho salvo.";
        renderCart();
        demoOrderNumber.textContent = order.orderNumber;
        demoOrderMessage.textContent = order.isRemote
            ? "Este pedido fictício foi salvo no Supabase. Nenhum pagamento foi realizado e nenhuma entrega foi solicitada."
            : "Este pedido fictício existe somente nesta página. Nada foi enviado ao Supabase, não houve pagamento e nenhuma entrega foi solicitada.";
        prepareWhatsAppDemoAction(order);
        closeCartDialog();
        demoOrderDialog.showModal();
    } catch (error) {
        checkoutStatus.textContent = serviceSelection.mode === "supabase" && /não confirmou a resposta/i.test(error.message)
            ? "A confirmação não chegou. O pedido pode ter sido gravado; confira a tabela orders antes de tentar novamente. Seu carrinho foi mantido."
            : "Não foi possível concluir a simulação. Seu carrinho foi mantido.";
        updateCartStatus(error.message || "Tente novamente.");
    } finally {
        creatingOrder = false;
        checkoutButton.textContent = "Finalizar pedido de demonstração";
        checkoutButton.disabled = cart.size === 0;
    }
});

demoOrderCloseButton.addEventListener("click", () => demoOrderDialog.close());
demoOrderDialog.addEventListener("close", hideWhatsAppDemoAction);

whatsAppDemoPrepareButton.addEventListener("click", () => {
    if (!confirmedRemoteDemoOrder) return;
    whatsAppDemoLink.hidden = true;
    whatsAppDemoLink.setAttribute("href", "https://wa.me/");
    try {
        whatsAppDemoLink.href = createWhatsAppDemoLink(whatsAppDemoNumber.value, confirmedRemoteDemoOrder);
        whatsAppDemoLink.hidden = false;
        whatsAppDemoInstructions.textContent = "Link pronto para o WhatsApp da pizzaria. Confira o destinatário e o pedido antes de tocar em Enviar no WhatsApp.";
    } catch (error) {
        whatsAppDemoInstructions.textContent = error.message;
    }
});

async function initialize() {
    pizzaList.setAttribute("aria-busy", "true");
    serviceModeStatus.textContent = serviceSelection.mode === "supabase"
        ? "Modo demonstração conectado ao Supabase: catálogo e pedidos são fictícios."
        : serviceSelection.notice || "Modo demonstração local: pedidos não são enviados nem salvos em um servidor.";
    try {
        products = validateCatalog(await serviceSelection.service.getProducts());
        if (products.length === 0 || products.some((product) => !product.isDemo)) {
            throw new Error("O catálogo de demonstração não está disponível.");
        }

        renderCatalog();
        const restored = readCart(storage, products);
        cart = restored.cart;
        if (!restored.available) {
            storageWarning = "O navegador bloqueou o armazenamento; o carrinho ficará apenas nesta página.";
        } else if (restored.recovered) {
            const saved = writeCart(storage, cart);
            storageWarning = saved
                ? "Dados antigos inválidos foram removidos do carrinho salvo."
                : "Dados antigos foram corrigidos, mas o navegador não salvou essa correção.";
        }
        renderCart();
    } catch {
        pizzaList.setAttribute("aria-busy", "false");
        catalogStatus.setAttribute("aria-busy", "false");
        catalogStatus.textContent = "Não foi possível carregar o cardápio demonstrativo. Atualize a página para tentar novamente.";
        catalogStatus.classList.remove("visually-hidden");
        checkoutButton.disabled = true;
        updateCartStatus("O catálogo não foi carregado; nenhum pedido pode ser criado.");
    }
}

initialize();
