const API_BASE = "http://127.0.0.1:8000";
const PAGE_META = {
    Dashboard: ["Store overview", "✨ Cold-start recommendation studio"],
    Recommendations: ["Personalized recommendations", "🎯 Made for each customer"],
    Customers: ["Customer directory", "👥 Know your audience"],
    Products: ["Product explorer", "🛍️ Find the right fit"],
    "Model Evaluation": ["Model evaluation", "🧠 Measure, learn, improve"]
};
const AVATAR_COLORS = ["#7047eb", "#e66d8d", "#168f82", "#dc8744", "#3978bb"];
const content = document.querySelector("#page-content");
const apiStatus = document.querySelector("#api-status");
const statusDot = document.querySelector(".status-dot");
let currentPage = "Dashboard";
let cachedCustomers = null;
let cachedProducts = null;

async function apiGet(path, params = {}) {
    const url = new URL(`${API_BASE}${path}`);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    const response = await fetch(url);
    if (!response.ok) {
        let detail = `${response.status} ${response.statusText}`;
        try {
            const body = await response.json();
            detail = body.detail || detail;
        } catch {
            // Keep the HTTP status when the server does not return JSON.
        }
        throw new Error(detail);
    }
    return response.json();
}

function setApiStatus(online) {
    apiStatus.textContent = online ? "API connected" : "API unavailable";
    statusDot.classList.toggle("online", online);
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

function number(value, decimals = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed)
        ? parsed.toLocaleString(undefined, { maximumFractionDigits: decimals, minimumFractionDigits: decimals })
        : "N/A";
}

function avatarMarkup(customerId, sizeClass = "") {
    const id = String(customerId || "Customer");
    const letters = id.match(/[A-Za-z]/);
    const digits = id.match(/\d/g);
    const initials = `${letters ? letters[0] : "C"}${digits ? digits[digits.length - 1] : "U"}`.toUpperCase();
    const colorIndex = [...id].reduce((sum, character) => sum + character.charCodeAt(0), 0) % AVATAR_COLORS.length;
    return `<span class="avatar ${sizeClass}" style="background:linear-gradient(145deg,${AVATAR_COLORS[colorIndex]},#17233c)" aria-label="Avatar for ${escapeHtml(id)}">${initials}</span>`;
}

function setLoading() {
    content.innerHTML = '<div class="loading-card"><span class="spinner"></span> Loading your workspace…</div>';
}

function showError(error) {
    setApiStatus(false);
    content.innerHTML = `<div class="error-card"><strong>Could not load this page.</strong><br>${escapeHtml(error.message)}<br><br>Check that the FastAPI backend is running at ${API_BASE}.</div>`;
}

function hero(title, description, icon, eyebrow) {
    return `<section class="hero"><div><div class="eyebrow">${escapeHtml(eyebrow)}</div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(description)}</p></div><div class="hero-art" aria-hidden="true"><span>${icon}</span><span>✨</span><span>🎁</span></div></section>`;
}

function metricCard(icon, label, value) {
    return `<article class="metric-card"><div class="metric-label"><span>${icon}</span>${escapeHtml(label)}</div><div class="metric-value">${escapeHtml(value)}</div></article>`;
}

function barPanel(title, entries, color = "#7047eb") {
    const max = Math.max(0, ...entries.map(([, value]) => Number(value) || 0));
    const rows = entries.length
        ? entries.map(([label, rawValue]) => {
            const value = Number(rawValue) || 0;
            const width = max > 0 ? Math.min(100, Math.max(0, value / max * 100)) : 0;
            return `<div class="bar-row"><span class="bar-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span><div class="bar-track"><div class="bar-fill" style="width:${width.toFixed(1)}%;background:${color}"></div></div><span class="bar-value">${number(value)}</span></div>`;
        }).join("")
        : '<p class="muted">No data available.</p>';
    return `<article class="panel"><div class="panel-title">${escapeHtml(title)}</div>${rows}</article>`;
}

async function renderDashboard() {
    const [stats, products, customers, metrics, categories] = await Promise.all([
        apiGet("/dashboard"), apiGet("/products"), apiGet("/customers"), apiGet("/metrics"), apiGet("/categories")
    ]);
    setApiStatus(true);
    const average = products.reduce((sum, product) => sum + (Number(product.Product_Rating) || 0), 0)
        / (products.filter((product) => Number.isFinite(Number(product.Product_Rating))).length || 1);
    const productMix = Object.entries(products.reduce((counts, product) => {
        const category = product.Category || "Unknown";
        counts[category] = (counts[category] || 0) + 1;
        return counts;
    }, {})).sort((a, b) => b[1] - a[1]);
    const segments = Object.entries(customers.reduce((counts, customer) => {
        const segment = customer.Customer_Segment || "Unknown";
        counts[segment] = (counts[segment] || 0) + 1;
        return counts;
    }, {})).sort((a, b) => b[1] - a[1]).slice(0, 7);
    const spotlight = [...products].sort((a, b) =>
        (Number(b.Probability_of_Recommendation) || 0) - (Number(a.Probability_of_Recommendation) || 0)
    )[0];
    const signal = Number(spotlight?.Probability_of_Recommendation);
    const score = Number.isFinite(signal) ? (signal >= 0 && signal <= 1 ? `${(signal * 100).toFixed(0)}%` : number(signal, 2)) : "N/A";
    const modelStatus = metrics.r2_score < 0
        ? "Treat recommendations as experimental ranking signals; the current evaluation R² is below zero."
        : "Baseline model is active. Continue validating ranked recommendations with real customer feedback.";
    content.innerHTML = `
        ${hero("Cold-start product recommendations", "Explore your catalog, understand customer segments, and discover ranked products using product attributes and lightweight browsing signals.", "🛍️", "CUSTOMER INTELLIGENCE")}
        <div class="metric-grid">
            ${metricCard("👥", "Customers", number(stats.total_customers))}
            ${metricCard("🛒", "Products", number(stats.total_products))}
            ${metricCard("🏷️", "Categories", number(stats.total_categories ?? categories.length))}
            ${metricCard("⭐", "Average rating", `${number(average, 2)} / 5`)}
        </div>
        <div class="section-heading"><div><h2>Store pulse</h2><p>A quick view of your catalog and shopper mix.</p></div></div>
        <div class="panel-grid">
            ${barPanel("🧺 Product mix by category", productMix)}
            ${barPanel("🧑‍🤝‍🧑 Customer communities", segments, "#ef8b67")}
        </div>
        <div class="section-heading"><div><h2>Highlights</h2><p>Catalog spotlight and model health.</p></div></div>
        <div class="panel-grid">
            <article class="panel">
                <div class="panel-title">🏆 Catalog spotlight</div>
                ${spotlight ? `<div class="spotlight"><div><div class="spotlight-id">${escapeHtml(spotlight.Product_ID)}</div><p class="muted">${escapeHtml(spotlight.Category)} · ${escapeHtml(spotlight.Brand || "Brand not listed")}</p></div><span class="score-pill">${score} signal</span></div><p class="muted">Price: ${number(spotlight.Price, 2)} · Rating: ${number(spotlight.Product_Rating, 1)}</p>` : '<p class="muted">No product score is available.</p>'}
            </article>
            <article class="panel"><div class="panel-title">🧠 Model signal</div><p class="muted">${escapeHtml(modelStatus)}</p><p class="muted">MAE: ${number(metrics.mae, 3)} · R²: ${number(metrics.r2_score, 3)}</p></article>
        </div>`;
}

async function loadCustomers() {
    if (!cachedCustomers) cachedCustomers = await apiGet("/customers");
    return cachedCustomers;
}

async function loadProducts() {
    if (!cachedProducts) cachedProducts = await apiGet("/products");
    return cachedProducts;
}

function customerTable(rows) {
    return `<div class="table-panel"><div class="table-scroll"><table><thead><tr><th>Customer</th><th>Segment</th><th>Age</th><th>Gender</th><th>Location</th><th>Avg. order</th></tr></thead><tbody>${rows.map((customer) => `<tr><td><div class="person-cell">${avatarMarkup(customer.Customer_ID)}<span class="table-id">${escapeHtml(customer.Customer_ID)}</span></div></td><td>${escapeHtml(customer.Customer_Segment || "—")}</td><td>${escapeHtml(customer.Age ?? "—")}</td><td>${escapeHtml(customer.Gender || "—")}</td><td>${escapeHtml(customer.Location || "—")}</td><td>${number(customer.Avg_Order_Value, 2)}</td></tr>`).join("")}</tbody></table></div></div>`;
}

function productTable(rows, showScore = false) {
    const scoreHeader = showScore ? "<th>Predicted score</th>" : "";
    return `<div class="table-panel"><div class="table-scroll"><table><thead><tr><th>Product</th><th>Category</th><th>Subcategory</th><th>Brand</th><th>Price</th><th>Rating</th>${scoreHeader}</tr></thead><tbody>${rows.map((product) => `<tr><td class="table-id">${escapeHtml(product.Product_ID)}</td><td>${escapeHtml(product.Category || "—")}</td><td>${escapeHtml(product.Subcategory || "—")}</td><td>${escapeHtml(product.Brand || "—")}</td><td>${number(product.Price, 2)}</td><td>⭐ ${number(product.Product_Rating, 1)}</td>${showScore ? `<td><span class="score-pill">${number(Number(product.Predicted_Score) * 100, 1)}%</span></td>` : ""}</tr>`).join("")}</tbody></table></div></div>`;
}

function downloadCsv(filename, records) {
    if (!records.length) return;
    const columns = [...new Set(records.flatMap((record) => Object.keys(record)))];
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [columns.map(quote).join(","), ...records.map((record) => columns.map((column) => quote(record[column])).join(","))].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}

async function renderCustomers() {
    const customers = await loadCustomers();
    setApiStatus(true);
    content.innerHTML = `
        ${hero("Customer directory", "Search customer profiles and filter the audience by segment or gender.", "👥", "KNOW YOUR AUDIENCE")}
        <div class="toolbar">
            <label class="field">Search ID or location<input id="customer-search" placeholder="🔎 Search customers"></label>
            <label class="field">Segment<select id="customer-segment"><option>All segments</option>${[...new Set(customers.map((item) => item.Customer_Segment).filter(Boolean))].sort().map((value) => `<option>${escapeHtml(value)}</option>`).join("")}</select></label>
            <label class="field">Gender<select id="customer-gender"><option>All genders</option>${[...new Set(customers.map((item) => item.Gender).filter(Boolean))].sort().map((value) => `<option>${escapeHtml(value)}</option>`).join("")}</select></label>
            <button class="btn" id="customer-export" type="button">⬇️ Export CSV</button>
        </div>
        <p class="muted" id="customer-count"></p><div id="customer-results"></div>`;
    const search = document.querySelector("#customer-search");
    const segment = document.querySelector("#customer-segment");
    const gender = document.querySelector("#customer-gender");
    const results = document.querySelector("#customer-results");
    const count = document.querySelector("#customer-count");
    function update() {
        const query = search.value.trim().toLowerCase();
        const filtered = customers.filter((customer) => {
            const searchable = `${customer.Customer_ID || ""} ${customer.Location || ""}`.toLowerCase();
            return (!query || searchable.includes(query))
                && (segment.value === "All segments" || customer.Customer_Segment === segment.value)
                && (gender.value === "All genders" || customer.Gender === gender.value);
        });
        count.textContent = `Showing ${number(filtered.length)} of ${number(customers.length)} customers`;
        results.innerHTML = filtered.length ? customerTable(filtered.slice(0, 500)) : '<div class="empty-state">No customers match those filters.</div>';
    }
    [search, segment, gender].forEach((input) => input.addEventListener("input", update));
    document.querySelector("#customer-export").addEventListener("click", () => downloadCsv("customers.csv", customers));
    update();
}

async function renderProducts() {
    const products = await loadProducts();
    const categories = [...new Set(products.map((product) => product.Category).filter(Boolean))].sort();
    const brands = [...new Set(products.map((product) => product.Brand).filter(Boolean))].sort();
    setApiStatus(true);
    content.innerHTML = `
        ${hero("Product explorer", "Find catalog items by category, brand, or product ID and export your filtered selection.", "🛍️", "FIND THE RIGHT FIT")}
        <div class="toolbar">
            <label class="field">Search ID or brand<input id="product-search" placeholder="🔎 Start typing to filter"></label>
            <label class="field">Category<select id="product-category"><option>All Categories</option>${categories.map((value) => `<option>${escapeHtml(value)}</option>`).join("")}</select></label>
            <label class="field">Brand<select id="product-brand"><option>All brands</option>${brands.map((value) => `<option>${escapeHtml(value)}</option>`).join("")}</select></label>
            <button class="btn" id="product-export" type="button">⬇️ Export CSV</button>
        </div>
        <p class="muted" id="product-count"></p><div id="product-results"></div>`;
    const search = document.querySelector("#product-search");
    const category = document.querySelector("#product-category");
    const brand = document.querySelector("#product-brand");
    const results = document.querySelector("#product-results");
    const count = document.querySelector("#product-count");
    let filtered = products;
    function update() {
        const query = search.value.trim().toLowerCase();
        filtered = products.filter((product) => {
            const searchable = `${product.Product_ID || ""} ${product.Brand || ""}`.toLowerCase();
            return (!query || searchable.includes(query))
                && (category.value === "All Categories" || product.Category === category.value)
                && (brand.value === "All brands" || product.Brand === brand.value);
        });
        count.textContent = `Showing ${number(filtered.length)} products`;
        results.innerHTML = filtered.length ? productTable(filtered.slice(0, 500)) : '<div class="empty-state">No products match those filters.</div>';
    }
    [search, category, brand].forEach((input) => input.addEventListener("input", update));
    document.querySelector("#product-export").addEventListener("click", () => downloadCsv("filtered_products.csv", filtered));
    update();
}

async function renderRecommendations() {
    const [customers, categories] = await Promise.all([loadCustomers(), apiGet("/categories")]);
    setApiStatus(true);
    const sample = customers[0] || {};
    content.innerHTML = `
        ${hero("Personalized recommendations", "Select a customer to rank products using the baseline model and the shopper's browsing categories.", "🎯", "MADE FOR EACH CUSTOMER")}
        <div class="toolbar">
            <label class="field">Customer ID<input id="recommend-customer" list="customer-options" value="${escapeHtml(sample.Customer_ID || "")}" placeholder="Type a customer ID"><datalist id="customer-options">${customers.map((customer) => `<option value="${escapeHtml(customer.Customer_ID)}">${escapeHtml(customer.Customer_Segment || "")}</option>`).join("")}</datalist></label>
            <label class="field">Category<select id="recommend-category"><option>All Categories</option>${categories.map((value) => `<option>${escapeHtml(value)}</option>`).join("")}</select></label>
            <label class="field">Number of picks<select id="recommend-limit">${[5, 10, 15, 20, 30].map((value) => `<option${value === 10 ? " selected" : ""}>${value}</option>`).join("")}</select></label>
            <button class="btn" id="recommend-run" type="button">✨ Get recommendations</button>
        </div>
        <div id="recommend-results"></div>`;
    const run = async () => {
        const customerId = document.querySelector("#recommend-customer").value.trim();
        const result = document.querySelector("#recommend-results");
        if (!customerId) {
            result.innerHTML = '<div class="empty-state">Enter a customer ID to get recommendations.</div>';
            return;
        }
        result.innerHTML = '<div class="loading-card"><span class="spinner"></span> Finding relevant products…</div>';
        try {
            const [customer, response] = await Promise.all([
                apiGet(`/customers/${encodeURIComponent(customerId)}`),
                apiGet(`/recommendations/${encodeURIComponent(customerId)}`, {
                    category: document.querySelector("#recommend-category").value,
                    limit: document.querySelector("#recommend-limit").value
                })
            ]);
            const rows = response.recommendations || [];
            result.innerHTML = `
                <article class="profile-card">${avatarMarkup(customer.Customer_ID, "large")}<div><div class="profile-name">${escapeHtml(customer.Customer_ID)}</div><div class="profile-meta">${escapeHtml(customer.Customer_Segment || "Segment not listed")} · ${escapeHtml(customer.Location || "Location not listed")}</div></div></article>
                <div class="metric-grid">
                    ${metricCard("🎂", "Age", escapeHtml(customer.Age ?? "N/A"))}
                    ${metricCard("👤", "Gender", escapeHtml(customer.Gender || "N/A"))}
                    ${metricCard("💜", "Segment", escapeHtml(customer.Customer_Segment || "N/A"))}
                    ${metricCard("💳", "Average order", number(customer.Avg_Order_Value, 2))}
                </div>
                <details class="history-panel"><summary>🧭 Customer browsing and purchase history</summary><p><strong>Browsing:</strong> ${escapeHtml(customer.Browsing_History || "Not available")}</p><p><strong>Purchases:</strong> ${escapeHtml(customer.Purchase_History || "Not available")}</p></details>
                <div class="section-heading"><div><h2>✨ Your product picks</h2><p>${number(rows.length)} recommendations, sorted by predicted score.</p></div>${rows.length ? '<button class="btn" id="recommend-export" type="button">⬇️ Export CSV</button>' : ""}</div>
                ${rows.length ? productTable(rows, true) : '<div class="empty-state">No products found for this category.</div>'}
                <p class="muted" style="margin-top:12px">Predicted scores are baseline model ranking signals, not calibrated probabilities.</p>`;
            const exportButton = document.querySelector("#recommend-export");
            if (exportButton) exportButton.addEventListener("click", () => downloadCsv(`recommendations_${customerId}.csv`, rows));
        } catch (error) {
            result.innerHTML = `<div class="error-card">${escapeHtml(error.message)}</div>`;
        }
    };
    document.querySelector("#recommend-run").addEventListener("click", run);
    document.querySelector("#recommend-customer").addEventListener("keydown", (event) => {
        if (event.key === "Enter") run();
    });
    await run();
}

async function renderModelEvaluation() {
    const metrics = await apiGet("/metrics");
    setApiStatus(true);
    const warning = metrics.r2_score < 0
        ? '<div class="callout">⚠️ The current R² is below zero, meaning this evaluation split performs worse than a mean-target baseline. Treat predicted scores as experimental ranking hints, not calibrated probabilities.</div>'
        : '<div class="callout">✅ The current R² is non-negative on this evaluation split. Continue validating recommendations against real customer feedback.</div>';
    content.innerHTML = `
        ${hero("Model evaluation", "Review the baseline model's prediction error and fit before relying on its recommendation scores.", "🧠", "MEASURE, LEARN, IMPROVE")}
        <div class="model-grid">
            ${metricCard("📏", "MAE", number(metrics.mae, 4))}
            ${metricCard("🧮", "MSE", number(metrics.mse, 4))}
            ${metricCard("📐", "RMSE", number(metrics.rmse, 4))}
            ${metricCard("🎯", "R² score", number(metrics.r2_score, 4))}
        </div>
        ${warning}
        <div class="section-heading"><div><h2>What these numbers mean</h2><p>How to interpret this regression model evaluation.</p></div></div>
        <div class="panel-grid">
            <article class="panel"><div class="panel-title">📏 Error measures</div><p class="muted"><strong>MAE</strong> is the average absolute prediction error.</p><p class="muted"><strong>MSE</strong> is the average squared error, so large misses count more.</p><p class="muted"><strong>RMSE</strong> expresses error in the target's original unit.</p></article>
            <article class="panel"><div class="panel-title">🎯 Model fit</div><p class="muted"><strong>R²</strong> compares the model with a mean-target baseline. A negative value means the model underperformed that baseline on this test split.</p><p class="muted">Use customer feedback and properly held-out future data before making business decisions.</p></article>
        </div>`;
}

async function renderPage(page) {
    currentPage = page;
    const meta = PAGE_META[page] || PAGE_META.Dashboard;
    document.querySelector("#current-section").textContent = page;
    document.querySelector("#page-title").textContent = meta[0];
    document.title = `${page} | Shopwise Studio`;
    document.querySelectorAll(".nav-link").forEach((button) => {
        const active = button.dataset.page === page;
        button.classList.toggle("active", active);
        button.setAttribute("aria-current", active ? "page" : "false");
    });
    setLoading();
    try {
        if (page === "Dashboard") await renderDashboard();
        else if (page === "Recommendations") await renderRecommendations();
        else if (page === "Customers") await renderCustomers();
        else if (page === "Products") await renderProducts();
        else await renderModelEvaluation();
    } catch (error) {
        showError(error);
    }
}

document.querySelectorAll("[data-page]").forEach((button) => {
    button.addEventListener("click", (event) => {
        event.preventDefault();
        if (button.dataset.page !== currentPage) renderPage(button.dataset.page);
    });
});

renderPage("Dashboard");
