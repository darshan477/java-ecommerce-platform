/* ShopVerse storefront — vanilla JS, no build step. */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    const MAX_QTY = 99;

    const state = {
        products: [],
        categories: [],
        cart: loadCart(),
        search: '',
        category: 'all',
        sort: 'featured',
        token: Api.getToken(),
        user: Api.getUser(),
        activeProduct: null,
        detailQty: 1,
        pendingCheckout: false,
        requestSeq: 0
    };

    /* ------------------------------------------------------------------ */
    /* Utilities                                                          */
    /* ------------------------------------------------------------------ */

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function money(value) {
        return usd.format(Number(value) || 0);
    }

    function initials(name) {
        return String(name || '?')
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join('');
    }

    function isAdmin() {
        return Boolean(state.user && state.user.role === 'ADMIN');
    }

    function setVisible(node, visible, display) {
        if (!node) return;
        node.style.display = visible ? (display || 'block') : 'none';
    }

    function loadCart() {
        try {
            const parsed = JSON.parse(localStorage.getItem(Api.CART_KEY) || '[]');
            if (!Array.isArray(parsed)) return [];
            return parsed
                .filter((item) => item && Number.isFinite(Number(item.id)) && Number(item.quantity) > 0)
                .map((item) => ({
                    id: Number(item.id),
                    name: String(item.name || 'Product'),
                    price: Number(item.price) || 0,
                    imageUrl: String(item.imageUrl || ''),
                    stock: Number(item.stock) || 0,
                    quantity: Math.min(Number(item.quantity), MAX_QTY)
                }));
        } catch (err) {
            return [];
        }
    }

    function saveCart() {
        localStorage.setItem(Api.CART_KEY, JSON.stringify(state.cart));
    }

    function cartCount() {
        return state.cart.reduce((sum, item) => sum + item.quantity, 0);
    }

    function cartSubtotal() {
        return state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    }

    function toast(message, type) {
        const palette = {
            success: 'border-emerald-200 bg-white text-emerald-900',
            error: 'border-red-200 bg-white text-red-900',
            info: 'border-slate-200 bg-white text-slate-900'
        };
        const iconColor = {
            success: 'bg-emerald-100 text-emerald-600',
            error: 'bg-red-100 text-red-600',
            info: 'bg-slate-100 text-slate-600'
        };
        const icons = {
            success: '<path d="m5 13 4 4L19 7" stroke-linecap="round" stroke-linejoin="round"/>',
            error: '<path d="M12 8v5m0 3.5v.5" stroke-linecap="round"/><circle cx="12" cy="12" r="9"/>',
            info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8.5V8" stroke-linecap="round"/>'
        };
        const kind = palette[type] ? type : 'info';

        const node = document.createElement('div');
        node.className = 'toast pointer-events-auto flex w-full items-start gap-3 rounded-2xl border bg-white px-4 py-3 shadow-lg ' + palette[kind];
        node.innerHTML =
            '<span class="grid h-7 w-7 shrink-0 place-items-center rounded-full ' + iconColor[kind] + '">' +
            '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' + icons[kind] + '</svg></span>' +
            '<p class="pt-0.5 text-sm font-semibold leading-snug">' + esc(message) + '</p>';

        $('toastHost').appendChild(node);
        window.setTimeout(() => {
            node.classList.add('is-leaving');
            window.setTimeout(() => node.remove(), 220);
        }, 3200);
    }

    function setBusy(button, busy, label) {
        if (!button) return;
        if (busy) {
            button.dataset.label = button.innerHTML;
            button.disabled = true;
            button.innerHTML =
                '<svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">' +
                '<path d="M12 3a9 9 0 1 0 9 9" stroke-linecap="round"/></svg><span>' + esc(label || 'Working…') + '</span>';
        } else {
            button.disabled = false;
            if (button.dataset.label) {
                button.innerHTML = button.dataset.label;
                delete button.dataset.label;
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Overlays                                                           */
    /* ------------------------------------------------------------------ */

    function syncScrollLock() {
        const overlayOpen = Boolean(document.querySelector('.overlay.is-open'));
        const cartOpen = $('cartDrawer').classList.contains('is-open');
        document.body.classList.toggle('overflow-hidden', overlayOpen || cartOpen);
    }

    function openModal(id) {
        const overlay = $(id);
        if (!overlay) return;
        if (overlay.hideTimer) {
            window.clearTimeout(overlay.hideTimer);
            overlay.hideTimer = null;
        }
        overlay.classList.remove('hidden');
        overlay.classList.add('flex');
        overlay.setAttribute('aria-hidden', 'false');
        window.requestAnimationFrame(() => overlay.classList.add('is-open'));
        syncScrollLock();
    }

    function closeModal(id) {
        const overlay = $(id);
        if (!overlay) return;
        overlay.classList.remove('is-open');
        overlay.setAttribute('aria-hidden', 'true');
        overlay.hideTimer = window.setTimeout(() => {
            overlay.hideTimer = null;
            if (!overlay.classList.contains('is-open')) {
                overlay.classList.add('hidden');
                overlay.classList.remove('flex');
                syncScrollLock();
            }
        }, 220);
    }

    function openCart() {
        $('cartBackdrop').classList.add('is-open');
        $('cartDrawer').classList.add('is-open');
        $('cartDrawer').setAttribute('aria-hidden', 'false');
        syncScrollLock();
    }

    function closeCart() {
        $('cartBackdrop').classList.remove('is-open');
        $('cartDrawer').classList.remove('is-open');
        $('cartDrawer').setAttribute('aria-hidden', 'true');
        syncScrollLock();
    }

    /* ------------------------------------------------------------------ */
    /* Catalogue                                                          */
    /* ------------------------------------------------------------------ */

    function stockBadge(product) {
        if (product.stock <= 0) {
            return { label: 'Sold out', cls: 'bg-red-50 text-red-600' };
        }
        if (product.stock <= 5) {
            return { label: 'Only ' + product.stock + ' left', cls: 'bg-amber-50 text-amber-700' };
        }
        return { label: 'In stock · ' + product.stock, cls: 'bg-emerald-50 text-emerald-700' };
    }

    function skeletonCard() {
        return '<div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">' +
            '<div class="skeleton aspect-square w-full"></div>' +
            '<div class="space-y-3 p-4">' +
            '<div class="skeleton h-3 w-1/3 rounded"></div>' +
            '<div class="skeleton h-4 w-4/5 rounded"></div>' +
            '<div class="skeleton h-9 w-full rounded-xl"></div>' +
            '</div></div>';
    }

    function renderSkeletons() {
        $('productGrid').innerHTML = new Array(8).fill(skeletonCard()).join('');
    }

    function sortProducts() {
        const list = state.products;
        switch (state.sort) {
            case 'price-asc':
                list.sort((a, b) => Number(a.price) - Number(b.price));
                break;
            case 'price-desc':
                list.sort((a, b) => Number(b.price) - Number(a.price));
                break;
            case 'name-asc':
                list.sort((a, b) => a.name.localeCompare(b.name));
                break;
            default:
                list.sort((a, b) => Number(a.id) - Number(b.id));
        }
    }

    function cardTemplate(product) {
        const stock = stockBadge(product);
        const soldOut = product.stock <= 0;
        const deleteButton = isAdmin()
            ? '<button type="button" data-delete="' + product.id + '" aria-label="Delete ' + esc(product.name) + '" ' +
              'class="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-red-600 shadow-sm backdrop-blur transition hover:bg-red-50">' +
              '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
              '<path d="M4 7h16M9 7V5h6v2m-8 0 1 12h8l1-12" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
            : '';

        return '<article class="product-card group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200/70">' +
            '<div class="relative aspect-square overflow-hidden bg-slate-100">' +
            '<img src="' + esc(product.imageUrl) + '" alt="' + esc(product.name) + '" loading="lazy" ' +
            'class="card-img h-full w-full object-cover" ' +
            'onerror="this.onerror=null;this.src=\'https://picsum.photos/seed/shopverse' + product.id + '/600/600\'">' +
            '<span class="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-700 backdrop-blur">' + esc(product.category) + '</span>' +
            deleteButton +
            (soldOut ? '<div class="absolute inset-0 grid place-items-center bg-white/60 backdrop-blur-[1px]"><span class="rounded-full bg-slate-900 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">Sold out</span></div>' : '') +
            '</div>' +
            '<div class="flex flex-1 flex-col p-4">' +
            '<h3 class="line-clamp-2 text-sm font-bold leading-snug text-slate-900">' +
            '<button type="button" data-details="' + product.id + '" class="text-left transition hover:text-brand-600">' + esc(product.name) + '</button>' +
            '</h3>' +
            '<div class="mt-2.5 flex items-center justify-between gap-2">' +
            '<span class="text-lg font-extrabold tracking-tight">' + money(product.price) + '</span>' +
            '<span class="rounded-full px-2 py-0.5 text-[10px] font-bold ' + stock.cls + '">' + stock.label + '</span>' +
            '</div>' +
            '<button type="button" data-add="' + product.id + '" ' + (soldOut ? 'disabled' : '') +
            ' class="mt-4 flex h-10 items-center justify-center gap-2 rounded-xl bg-ink text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300">' +
            '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<path d="M4 5h2l2.2 10.2a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L21 8H7" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            (soldOut ? 'Sold out' : 'Add to cart') +
            '</button></div></article>';
    }

    function renderProducts() {
        const grid = $('productGrid');
        const empty = $('emptyState');

        if (!state.products.length) {
            grid.innerHTML = '';
            setVisible(empty, true, 'flex');
        } else {
            setVisible(empty, false);
            grid.innerHTML = state.products.map(cardTemplate).join('');
        }

        const total = state.products.length;
        const filterBits = [];
        if (state.search) filterBits.push('“' + state.search + '”');
        if (state.category !== 'all') filterBits.push(state.category);
        $('resultCount').textContent = total + (total === 1 ? ' product' : ' products') +
            (filterBits.length ? ' · filtered by ' + filterBits.join(' · ') : ' · free shipping over $75');
    }

    async function loadProducts(initial) {
        const seq = ++state.requestSeq;
        try {
            const products = await Api.products.list(state.search, state.category);
            if (seq !== state.requestSeq) return;

            state.products = products;
            sortProducts();
            renderProducts();

            if (initial) {
                $('heroProductCount').textContent = products.length;
            }
            if (!state.search && state.category === 'all') {
                syncCartWithCatalogue(products);
            }
        } catch (err) {
            if (seq !== state.requestSeq) return;
            $('productGrid').innerHTML =
                '<div class="col-span-full rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm font-semibold text-red-700">' +
                'Could not load products: ' + esc(err.message) + '</div>';
        }
    }

    function syncCartWithCatalogue(products) {
        if (!state.cart.length) return;
        const byId = new Map(products.map((p) => [Number(p.id), p]));
        let changed = false;

        state.cart = state.cart.filter((item) => {
            const live = byId.get(Number(item.id));
            if (!live || live.stock <= 0) {
                changed = true;
                return false;
            }
            const nextQty = Math.min(item.quantity, live.stock);
            if (nextQty !== item.quantity) {
                item.quantity = nextQty;
                changed = true;
            }
            if (item.price !== Number(live.price) || item.name !== live.name || item.stock !== live.stock) {
                item.price = Number(live.price);
                item.name = live.name;
                item.imageUrl = live.imageUrl;
                item.stock = live.stock;
                changed = true;
            }
            return true;
        });

        if (changed) {
            saveCart();
            renderCart();
        }
    }

    function renderCategories() {
        const chips = ['<button type="button" data-category="all" class="category-chip shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition">All products</button>']
            .concat(state.categories.map((category) =>
                '<button type="button" data-category="' + esc(category) + '" class="category-chip shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition">' + esc(category) + '</button>'));

        $('categoryChips').innerHTML = chips.join('');
        paintCategoryChips();
    }

    function paintCategoryChips() {
        document.querySelectorAll('.category-chip').forEach((chip) => {
            const active = chip.dataset.category === state.category;
            chip.className = 'category-chip shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ' +
                (active
                    ? 'border-ink bg-ink text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900');
        });
    }

    function applyCategory(category) {
        state.category = category;
        paintCategoryChips();
        loadProducts(false);
    }

    /* ------------------------------------------------------------------ */
    /* Product detail                                                     */
    /* ------------------------------------------------------------------ */

    function renderDetailQty() {
        $('pmQty').textContent = String(state.detailQty);
    }

    async function openProduct(id) {
        let product = state.products.find((p) => Number(p.id) === Number(id));
        if (!product) {
            try {
                product = await Api.products.get(id);
            } catch (err) {
                toast(err.message, 'error');
                return;
            }
        }

        state.activeProduct = product;
        state.detailQty = product.stock > 0 ? 1 : 0;
        renderDetailQty();

        $('pmImage').src = product.imageUrl;
        $('pmImage').alt = product.name;
        $('pmImage').onerror = function () {
            this.onerror = null;
            this.src = 'https://picsum.photos/seed/shopverse' + product.id + '/800/800';
        };
        $('pmCategory').textContent = product.category;
        $('pmName').textContent = product.name;
        $('pmPrice').textContent = money(product.price);
        $('pmDescription').textContent = product.description;

        const stock = $('pmStock');
        if (product.stock <= 0) {
            stock.textContent = 'Sold out';
            stock.className = 'mt-2 text-sm font-semibold text-red-600';
        } else if (product.stock <= 5) {
            stock.textContent = 'Only ' + product.stock + ' left in stock';
            stock.className = 'mt-2 text-sm font-semibold text-amber-700';
        } else {
            stock.textContent = 'In stock · ' + product.stock + ' available';
            stock.className = 'mt-2 text-sm font-semibold text-emerald-700';
        }

        const add = $('pmAdd');
        add.disabled = product.stock <= 0;
        add.innerHTML = product.stock <= 0
            ? 'Sold out'
            : '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h2l2.2 10.2a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L21 8H7" stroke-linecap="round" stroke-linejoin="round"/></svg>Add to cart';

        openModal('productModal');
    }

    /* ------------------------------------------------------------------ */
    /* Cart                                                               */
    /* ------------------------------------------------------------------ */

    function addToCart(product, quantity) {
        if (!product) return;
        if (product.stock <= 0) {
            toast('That product is sold out.', 'error');
            return;
        }

        const existing = state.cart.find((item) => Number(item.id) === Number(product.id));
        const previousQty = existing ? existing.quantity : 0;
        const requested = previousQty + quantity;
        const capped = Math.min(requested, product.stock, MAX_QTY);

        if (existing && capped === previousQty) {
            toast('You already have the maximum available quantity in your cart.', 'info');
            return;
        }

        if (existing) {
            existing.quantity = capped;
            existing.price = Number(product.price);
            existing.stock = product.stock;
            existing.name = product.name;
            existing.imageUrl = product.imageUrl;
        } else {
            state.cart.push({
                id: Number(product.id),
                name: product.name,
                price: Number(product.price),
                imageUrl: product.imageUrl,
                stock: product.stock,
                quantity: capped
            });
        }

        saveCart();
        renderCart();
        toast((capped - previousQty) + ' × ' + product.name + ' added to cart', 'success');
    }

    function changeQuantity(productId, delta) {
        const item = state.cart.find((entry) => Number(entry.id) === Number(productId));
        if (!item) return;

        const next = item.quantity + delta;
        if (next < 1) {
            removeFromCart(productId);
            return;
        }
        if (next > item.stock) {
            toast('Only ' + item.stock + ' unit(s) available.', 'info');
            return;
        }
        if (next > MAX_QTY) {
            toast('Maximum quantity per item is ' + MAX_QTY + '.', 'info');
            return;
        }

        item.quantity = next;
        saveCart();
        renderCart();
    }

    function removeFromCart(productId) {
        state.cart = state.cart.filter((entry) => Number(entry.id) !== Number(productId));
        saveCart();
        renderCart();
    }

    function cartLine(item) {
        return '<div class="flex gap-3 border-b border-slate-100 pb-4" data-cart-id="' + item.id + '">' +
            '<img src="' + esc(item.imageUrl) + '" alt="" class="h-20 w-20 shrink-0 rounded-xl object-cover" ' +
            'onerror="this.onerror=null;this.src=\'https://picsum.photos/seed/shopverse' + item.id + '/200/200\'">' +
            '<div class="min-w-0 flex-1">' +
            '<div class="flex items-start justify-between gap-2">' +
            '<p class="line-clamp-2 text-sm font-semibold leading-snug">' + esc(item.name) + '</p>' +
            '<button type="button" data-cart-remove aria-label="Remove ' + esc(item.name) + '" class="grid h-6 w-6 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-red-600">' +
            '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V5h6v2m-8 0 1 12h8l1-12" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
            '</div>' +
            '<p class="mt-0.5 text-xs text-slate-500">' + money(item.price) + ' each</p>' +
            '<div class="mt-2 flex items-center justify-between">' +
            '<div class="flex h-8 items-center rounded-lg border border-slate-200">' +
            '<button type="button" data-cart-dec aria-label="Decrease quantity" class="grid h-full w-8 place-items-center rounded-l-lg text-slate-500 transition hover:bg-slate-100">' +
            '<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14" stroke-linecap="round"/></svg></button>' +
            '<span class="w-7 text-center text-xs font-bold">' + item.quantity + '</span>' +
            '<button type="button" data-cart-inc aria-label="Increase quantity" class="grid h-full w-8 place-items-center rounded-r-lg text-slate-500 transition hover:bg-slate-100">' +
            '<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg></button>' +
            '</div>' +
            '<span class="text-sm font-bold">' + money(item.price * item.quantity) + '</span>' +
            '</div></div></div>';
    }

    function renderCart() {
        const count = cartCount();
        const subtotal = cartSubtotal();
        const empty = state.cart.length === 0;

        const badge = $('cartCount');
        badge.textContent = String(count);
        setVisible(badge, count > 0, 'inline-block');

        $('cartItemCount').textContent = count + (count === 1 ? ' item' : ' items');
        $('cartItems').innerHTML = state.cart.map(cartLine).join('');
        setVisible($('cartItems'), !empty);
        setVisible($('cartEmpty'), empty, 'flex');
        setVisible($('cartFooter'), !empty);

        $('cartSubtotal').textContent = money(subtotal);
        $('cartShipping').textContent = 'Free';
        $('cartTotal').textContent = money(subtotal);
        $('checkoutButton').disabled = empty;
    }

    /* ------------------------------------------------------------------ */
    /* Authentication                                                     */
    /* ------------------------------------------------------------------ */

    function renderAuthArea() {
        const area = $('authArea');

        if (state.user) {
            area.innerHTML =
                '<div class="flex items-center gap-1.5">' +
                '<span class="hidden h-9 w-9 place-items-center rounded-full bg-brand-100 text-[11px] font-extrabold text-brand-700 sm:grid" title="' + esc(state.user.fullName) + '">' + esc(initials(state.user.fullName)) + '</span>' +
                '<span class="hidden max-w-[110px] truncate text-sm font-semibold lg:block">' + esc(state.user.fullName) + '</span>' +
                '<button type="button" data-action="logout" title="Sign out" aria-label="Sign out" ' +
                'class="grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900">' +
                '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">' +
                '<path d="M15 12H4m4-4-4 4 4 4" stroke-linecap="round" stroke-linejoin="round"/>' +
                '<path d="M10 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-8" stroke-linecap="round"/></svg></button>' +
                '</div>';
        } else {
            area.innerHTML =
                '<button type="button" data-action="login" class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100">' +
                '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.5 3.6-5.5 7-5.5s6.2 2 7 5.5" stroke-linecap="round"/></svg>' +
                'Sign in</button>';
        }

        setVisible($('ordersButton'), Boolean(state.user), 'inline-flex');
        setVisible($('adminButton'), isAdmin(), 'inline-flex');
    }

    function clearAuthError() {
        const box = $('authError');
        box.textContent = '';
        setVisible(box, false);
    }

    function showAuthError(message) {
        const box = $('authError');
        box.textContent = message;
        setVisible(box, true);
    }

    function switchAuthTab(tab) {
        const login = tab !== 'register';
        $('loginForm').classList.toggle('hidden', !login);
        $('registerForm').classList.toggle('hidden', login);
        $('authTitle').textContent = login ? 'Welcome back' : 'Create your account';
        $('tabLogin').className = 'rounded-lg px-3 py-2 text-sm transition ' + (login ? 'bg-white font-bold shadow-sm' : 'font-semibold text-slate-500 hover:text-slate-900');
        $('tabRegister').className = 'rounded-lg px-3 py-2 text-sm transition ' + (!login ? 'bg-white font-bold shadow-sm' : 'font-semibold text-slate-500 hover:text-slate-900');
        clearAuthError();
    }

    function openAuth(tab) {
        switchAuthTab(tab || 'login');
        openModal('authModal');
        window.setTimeout(() => {
            if (tab === 'register') $('registerName').focus();
            else $('loginEmail').focus();
        }, 260);
    }

    function onAuthenticated(auth) {
        Api.setSession(auth);
        state.token = auth.token;
        state.user = { email: auth.email, fullName: auth.fullName, role: auth.role };
        renderAuthArea();
        closeModal('authModal');
        toast('Welcome, ' + auth.fullName.split(' ')[0] + '!', 'success');

        if (state.pendingCheckout) {
            state.pendingCheckout = false;
            openCheckout();
        }
    }

    async function handleLogin(event) {
        event.preventDefault();
        const button = event.target.querySelector('button[type="submit"]');
        const email = $('loginEmail').value.trim();
        const password = $('loginPassword').value;

        if (!email || !password) {
            showAuthError('Please enter your email and password.');
            return;
        }

        clearAuthError();
        setBusy(button, true, 'Signing in…');
        try {
            const auth = await Api.auth.login(email, password);
            onAuthenticated(auth);
        } catch (err) {
            showAuthError(err.message);
        } finally {
            setBusy(button, false);
        }
    }

    async function handleRegister(event) {
        event.preventDefault();
        const button = event.target.querySelector('button[type="submit"]');
        const fullName = $('registerName').value.trim();
        const email = $('registerEmail').value.trim();
        const password = $('registerPassword').value;

        if (!fullName || !email || !password) {
            showAuthError('All fields are required.');
            return;
        }
        if (password.length < 8) {
            showAuthError('Password must be at least 8 characters.');
            return;
        }

        clearAuthError();
        setBusy(button, true, 'Creating account…');
        try {
            const auth = await Api.auth.register(fullName, email, password);
            onAuthenticated(auth);
            event.target.reset();
        } catch (err) {
            showAuthError(err.message);
        } finally {
            setBusy(button, false);
        }
    }

    async function demoLogin() {
        const button = $('demoLogin');
        setBusy(button, true, 'Signing in…');
        try {
            const auth = await Api.auth.login('user@example.com', 'password123');
            onAuthenticated(auth);
        } catch (err) {
            showAuthError(err.message);
        } finally {
            setBusy(button, false);
        }
    }

    function logout() {
        Api.clearSession();
        state.token = null;
        state.user = null;
        renderAuthArea();
        closeModal('ordersModal');
        closeModal('adminModal');
        toast('You have been signed out.', 'info');
    }

    async function validateSession() {
        if (!state.token) return;
        try {
            const me = await Api.auth.me();
            state.user = { email: me.email, fullName: me.fullName, role: me.role };
            Api.updateUser(state.user);
            renderAuthArea();
        } catch (err) {
            if (err.status === 401) {
                Api.clearSession();
                state.token = null;
                state.user = null;
                renderAuthArea();
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Checkout                                                           */
    /* ------------------------------------------------------------------ */

    function renderCheckout() {
        $('checkoutItems').innerHTML = state.cart.map((item) =>
            '<li class="flex items-start justify-between gap-3 text-sm">' +
            '<div class="min-w-0"><p class="line-clamp-2 font-semibold leading-snug">' + esc(item.name) + '</p>' +
            '<p class="text-xs text-slate-500">Qty ' + item.quantity + ' × ' + money(item.price) + '</p></div>' +
            '<span class="font-bold">' + money(item.price * item.quantity) + '</span></li>').join('');

        const subtotal = cartSubtotal();
        $('coSubtotal').textContent = money(subtotal);
        $('coShipping').textContent = 'Free';
        $('coTotal').textContent = money(subtotal);

        if (state.user) {
            if (!$('coName').value) $('coName').value = state.user.fullName || '';
        }
    }

    function openCheckout() {
        if (!state.cart.length) {
            toast('Your cart is empty — add a product first.', 'info');
            return;
        }
        if (!state.token) {
            state.pendingCheckout = true;
            closeCart();
            toast('Sign in to complete your order.', 'info');
            openAuth('login');
            return;
        }
        setVisible($('checkoutError'), false);
        renderCheckout();
        closeCart();
        openModal('checkoutModal');
    }

    async function handleCheckout(event) {
        event.preventDefault();
        const button = $('placeOrder');
        const errorBox = $('checkoutError');

        const payload = {
            items: state.cart.map((item) => ({ productId: item.id, quantity: item.quantity })),
            fullName: $('coName').value.trim(),
            address: $('coAddress').value.trim(),
            city: $('coCity').value.trim(),
            postalCode: $('coPostal').value.trim(),
            phone: $('coPhone').value.trim()
        };

        if (!payload.items.length) {
            errorBox.textContent = 'Your cart is empty.';
            setVisible(errorBox, true);
            return;
        }
        if (!payload.fullName || !payload.address || !payload.city || !payload.postalCode || !payload.phone) {
            errorBox.textContent = 'Please complete every shipping field.';
            setVisible(errorBox, true);
            return;
        }

        setVisible(errorBox, false);
        setBusy(button, true, 'Placing order…');

        try {
            const order = await Api.orders.checkout(payload);
            state.cart = [];
            saveCart();
            renderCart();
            closeModal('checkoutModal');
            showSuccess(order);
            loadProducts(false);
        } catch (err) {
            if (err.status === 401) {
                Api.clearSession();
                state.token = null;
                state.user = null;
                state.pendingCheckout = true;
                renderAuthArea();
                closeModal('checkoutModal');
                openAuth('login');
                toast('Your session expired — please sign in again.', 'error');
            } else {
                errorBox.textContent = err.message;
                setVisible(errorBox, true);
            }
        } finally {
            setBusy(button, false);
        }
    }

    function showSuccess(order) {
        $('successOrderNumber').textContent = order.orderNumber;
        $('successTotal').textContent = money(order.total);
        $('successItems').innerHTML = (order.items || []).map((item) =>
            '<li class="flex justify-between gap-3"><span class="truncate">' + item.quantity + ' × ' + esc(item.name) + '</span>' +
            '<span class="shrink-0 font-semibold">' + money(item.lineTotal) + '</span></li>').join('');
        openModal('successModal');
    }

    /* ------------------------------------------------------------------ */
    /* Orders                                                             */
    /* ------------------------------------------------------------------ */

    function statusBadge(status) {
        const styles = {
            CONFIRMED: 'bg-brand-50 text-brand-700',
            SHIPPED: 'bg-amber-50 text-amber-700',
            DELIVERED: 'bg-emerald-50 text-emerald-700',
            CANCELLED: 'bg-red-50 text-red-600'
        };
        return '<span class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ' +
            (styles[status] || 'bg-slate-100 text-slate-600') + '">' + esc(status) + '</span>';
    }

    function orderCard(order) {
        const items = (order.items || []).map((item) =>
            '<li class="flex justify-between gap-3"><span class="truncate">' + item.quantity + ' × ' + esc(item.name) + '</span>' +
            '<span class="shrink-0">' + money(item.lineTotal) + '</span></li>').join('');

        return '<article class="rounded-2xl border border-slate-200 p-4">' +
            '<div class="flex items-start justify-between gap-3">' +
            '<div><p class="font-mono text-xs text-slate-500">' + esc(order.orderNumber) + '</p>' +
            '<p class="mt-1 text-sm font-bold">' + (order.items || []).reduce((n, i) => n + i.quantity, 0) + ' item(s) · ' + money(order.total) + '</p></div>' +
            statusBadge(order.status) + '</div>' +
            '<p class="mt-1 text-xs text-slate-500">' + new Date(order.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) + '</p>' +
            '<ul class="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">' + items + '</ul>' +
            '<p class="mt-3 text-xs text-slate-500">Ships to ' + esc(order.shippingName) + ' · ' + esc(order.shippingAddress) + ', ' + esc(order.shippingCity) + ' ' + esc(order.shippingPostalCode) + '</p>' +
            '</article>';
    }

    async function openOrders() {
        if (!state.token) {
            openAuth('login');
            return;
        }
        openModal('ordersModal');
        setVisible($('ordersList'), true, 'block');
        $('ordersList').innerHTML =
            '<div class="space-y-3"><div class="skeleton h-24 rounded-2xl"></div><div class="skeleton h-24 rounded-2xl"></div></div>';
        setVisible($('ordersEmpty'), false);

        try {
            const orders = await Api.orders.list();
            if (!orders.length) {
                $('ordersList').innerHTML = '';
                setVisible($('ordersList'), false);
                setVisible($('ordersEmpty'), true, 'flex');
                return;
            }
            setVisible($('ordersEmpty'), false);
            setVisible($('ordersList'), true, 'block');
            $('ordersList').innerHTML = orders.map(orderCard).join('');
        } catch (err) {
            if (err.status === 401) {
                closeModal('ordersModal');
                logout();
                openAuth('login');
            } else {
                $('ordersList').innerHTML = '<p class="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">' + esc(err.message) + '</p>';
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Admin                                                              */
    /* ------------------------------------------------------------------ */

    function adminRow(product) {
        return '<div class="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5">' +
            '<img src="' + esc(product.imageUrl) + '" alt="" class="h-10 w-10 shrink-0 rounded-lg object-cover">' +
            '<div class="min-w-0 flex-1"><p class="truncate text-sm font-semibold">' + esc(product.name) + '</p>' +
            '<p class="text-xs text-slate-500">' + money(product.price) + ' · ' + product.stock + ' in stock · ' + esc(product.category) + '</p></div>' +
            '<button type="button" data-admin-delete="' + product.id + '" class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600" aria-label="Delete ' + esc(product.name) + '">' +
            '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V5h6v2m-8 0 1 12h8l1-12" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
            '</div>';
    }

    async function openAdmin() {
        if (!isAdmin()) return;
        openModal('adminModal');
        $('adminProducts').innerHTML = '<div class="skeleton h-14 rounded-xl"></div><div class="skeleton mt-2 h-14 rounded-xl"></div>';
        try {
            const products = await Api.products.list('', 'all');
            $('adminProducts').innerHTML = products.map(adminRow).join('');
        } catch (err) {
            $('adminProducts').innerHTML = '<p class="text-sm font-semibold text-red-600">' + esc(err.message) + '</p>';
        }
    }

    async function handleAdminCreate(event) {
        event.preventDefault();
        const button = event.target.querySelector('button[type="submit"]');
        const errorBox = $('adminError');

        const payload = {
            name: $('apName').value.trim(),
            category: $('apCategory').value.trim(),
            price: Number($('apPrice').value),
            stock: Number($('apStock').value),
            imageUrl: $('apImage').value.trim(),
            description: $('apDescription').value.trim()
        };

        if (!payload.name || !payload.category || !payload.imageUrl || !payload.description ||
            !Number.isFinite(payload.price) || payload.price <= 0 ||
            !Number.isInteger(payload.stock) || payload.stock < 0) {
            errorBox.textContent = 'Please fill in every field with a valid price and stock.';
            setVisible(errorBox, true);
            return;
        }

        setVisible(errorBox, false);
        setBusy(button, true, 'Adding…');
        try {
            await Api.products.create(payload);
            event.target.reset();
            toast('Product added to the catalogue.', 'success');
            await openAdmin();
            await loadProducts(false);
        } catch (err) {
            if (err.status === 401 || err.status === 403) {
                closeModal('adminModal');
                logout();
                openAuth('login');
                toast('Admin session expired — please sign in again.', 'error');
            } else {
                errorBox.textContent = err.message;
                setVisible(errorBox, true);
            }
        } finally {
            setBusy(button, false);
        }
    }

    async function deleteProduct(id) {
        const product = state.products.find((p) => Number(p.id) === Number(id));
        const label = product ? product.name : 'this product';
        if (!window.confirm('Delete "' + label + '" from the catalogue?')) return;

        try {
            await Api.products.remove(id);
            toast('Product deleted.', 'success');
            state.cart = state.cart.filter((item) => Number(item.id) !== Number(id));
            saveCart();
            renderCart();
            await loadProducts(false);
            if ($('adminModal').classList.contains('is-open')) {
                await openAdmin();
            }
        } catch (err) {
            if (err.status === 401 || err.status === 403) {
                closeModal('adminModal');
                logout();
                openAuth('login');
            } else {
                toast(err.message, 'error');
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Wiring                                                             */
    /* ------------------------------------------------------------------ */

    function wireEvents() {
        $('cartButton').addEventListener('click', openCart);
        $('cartClose').addEventListener('click', closeCart);
        $('cartBackdrop').addEventListener('click', closeCart);
        $('cartContinue').addEventListener('click', closeCart);
        $('checkoutButton').addEventListener('click', openCheckout);

        $('ordersButton').addEventListener('click', openOrders);
        $('adminButton').addEventListener('click', openAdmin);

        $('authArea').addEventListener('click', (event) => {
            if (event.target.closest('[data-action="login"]')) openAuth('login');
            if (event.target.closest('[data-action="logout"]')) logout();
        });

        $('heroDemoLogin').addEventListener('click', () => {
            openAuth('login');
            demoLogin();
        });

        $('tabLogin').addEventListener('click', () => switchAuthTab('login'));
        $('tabRegister').addEventListener('click', () => switchAuthTab('register'));
        $('loginForm').addEventListener('submit', handleLogin);
        $('registerForm').addEventListener('submit', handleRegister);
        $('demoLogin').addEventListener('click', demoLogin);

        $('checkoutForm').addEventListener('submit', handleCheckout);
        $('adminForm').addEventListener('submit', handleAdminCreate);

        $('successContinue').addEventListener('click', () => {
            closeModal('successModal');
            document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
        });
        $('successViewOrders').addEventListener('click', () => {
            closeModal('successModal');
            openOrders();
        });

        document.querySelectorAll('[data-close]').forEach((node) => {
            node.addEventListener('click', () => closeModal(node.dataset.close));
        });

        $('categoryChips').addEventListener('click', (event) => {
            const chip = event.target.closest('[data-category]');
            if (chip) applyCategory(chip.dataset.category);
        });

        $('productGrid').addEventListener('click', (event) => {
            const add = event.target.closest('[data-add]');
            if (add) {
                const product = state.products.find((p) => Number(p.id) === Number(add.dataset.add));
                if (product) addToCart(product, 1);
                return;
            }
            const details = event.target.closest('[data-details]');
            if (details) {
                openProduct(details.dataset.details);
                return;
            }
            const del = event.target.closest('[data-delete]');
            if (del) {
                event.stopPropagation();
                deleteProduct(del.dataset.delete);
            }
        });

        $('cartItems').addEventListener('click', (event) => {
            const line = event.target.closest('[data-cart-id]');
            if (!line) return;
            const id = line.dataset.cartId;
            if (event.target.closest('[data-cart-inc]')) changeQuantity(id, 1);
            else if (event.target.closest('[data-cart-dec]')) changeQuantity(id, -1);
            else if (event.target.closest('[data-cart-remove]')) removeFromCart(id);
        });

        $('pmMinus').addEventListener('click', () => {
            if (!state.activeProduct) return;
            state.detailQty = Math.max(1, state.detailQty - 1);
            renderDetailQty();
        });
        $('pmPlus').addEventListener('click', () => {
            if (!state.activeProduct) return;
            if (state.detailQty >= state.activeProduct.stock) {
                toast('Only ' + state.activeProduct.stock + ' available.', 'info');
                return;
            }
            state.detailQty = Math.min(state.activeProduct.stock, state.detailQty + 1);
            renderDetailQty();
        });
        $('pmAdd').addEventListener('click', () => {
            if (!state.activeProduct) return;
            addToCart(state.activeProduct, Math.max(1, state.detailQty));
            closeModal('productModal');
            openCart();
        });

        let searchTimer = null;
        const onSearch = (value) => {
            window.clearTimeout(searchTimer);
            searchTimer = window.setTimeout(() => {
                state.search = value.trim();
                loadProducts(false);
            }, 260);
        };

        $('searchInput').addEventListener('input', (event) => {
            $('searchInputMobile').value = event.target.value;
            onSearch(event.target.value);
        });
        $('searchInputMobile').addEventListener('input', (event) => {
            $('searchInput').value = event.target.value;
            onSearch(event.target.value);
        });

        $('sortSelect').addEventListener('change', (event) => {
            state.sort = event.target.value;
            sortProducts();
            renderProducts();
        });

        $('clearFilters').addEventListener('click', () => {
            state.search = '';
            state.category = 'all';
            $('searchInput').value = '';
            $('searchInputMobile').value = '';
            paintCategoryChips();
            loadProducts(false);
        });

        document.querySelectorAll('[data-footer-category]').forEach((link) => {
            link.addEventListener('click', (event) => {
                event.preventDefault();
                applyCategory(link.dataset.footerCategory);
                document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
            });
        });

        $('adminProducts').addEventListener('click', (event) => {
            const button = event.target.closest('[data-admin-delete]');
            if (button) deleteProduct(button.dataset.adminDelete);
        });

        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            const overlays = Array.from(document.querySelectorAll('.overlay.is-open'));
            if (overlays.length) {
                closeModal(overlays[overlays.length - 1].id);
            } else if ($('cartDrawer').classList.contains('is-open')) {
                closeCart();
            }
        });
    }

    async function init() {
        renderSkeletons();
        renderCart();
        renderAuthArea();
        wireEvents();

        try {
            state.categories = await Api.products.categories();
            renderCategories();
        } catch (err) {
            state.categories = [];
        }

        await loadProducts(true);

        if (state.token) {
            validateSession();
        }
    }

    init();
})();
