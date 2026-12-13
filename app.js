"use strict";

const STORAGE_KEY = "daybook-records-v1";
const METHODS = ["Cash", "K-net", "Link", "Wamd", "Coins"];
const EXPENSE_CATEGORIES = ["Staff salary", "Shop rent", "Fridge repair", "Bike repair", "Mobile bill", "Meals", "Other"];
const $ = (selector) => document.querySelector(selector);
const recordDialog = $("#record-dialog");
const confirmDialog = $("#confirm-dialog");
const form = $("#record-form");
const dateInput = $("#date-input");
const amountInput = $("#amount-input");
const paidInput = $("#paid-input");
const methodInput = $("#method-input");
let records = [];
let currentView = "overview";

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function money(value) {
  return new Intl.NumberFormat("en-KW", {
    style: "currency",
    currency: "KWD",
    minimumFractionDigits: 3,
    maximumFractionDigits: 3
  }).format(value);
}

function estimatedSaleCost(amount) {
  return Math.round(amount * 0.65 * 1000) / 1000;
}

function updateSaleEstimate() {
  const amount = Number(amountInput.value);
  const saleAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const cost = estimatedSaleCost(saleAmount);
  $("#sale-cost-preview").textContent = money(cost);
  $("#sale-profit-preview").textContent = money(saleAmount - cost);
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function loadRecords() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.some((item) =>
    !item || typeof item.id !== "string" ||
    !["sale", "purchase", "payment", "expense"].includes(item.type) ||
    !Number.isFinite(item.amount) || item.amount <= 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(item.date)
  )) {
    throw new Error("Saved data is not in the expected format. Restore a valid Daybook backup to continue.");
  }
  return parsed;
}

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    $("#storage-notice").hidden = true;
  } catch (error) {
    $("#storage-error").textContent = error instanceof Error ? error.message : "The browser storage is unavailable.";
    $("#storage-notice").hidden = false;
  }
}

function getCustomerBalances() {
  const balances = new Map();
  for (const record of records) {
    const customer = (record.customer || "").trim();
    if (!customer) continue;
    const key = customer.toLocaleLowerCase();
    const balance = balances.get(key) || { name: customer, due: 0, sales: 0 };
    if (record.type === "sale") {
      balance.due += record.amount - (record.paid || 0);
      balance.sales += 1;
    } else if (record.type === "payment") {
      balance.due -= record.amount;
    }
    balances.set(key, balance);
  }
  return [...balances.values()]
    .map((item) => ({ ...item, due: Math.max(0, Math.round(item.due * 1000) / 1000) }))
    .filter((item) => item.due > 0)
    .sort((a, b) => b.due - a.due);
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("en-KW", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function recordLabel(record) {
  if (record.type === "sale") return `Sale${record.customer ? ` · ${record.customer}` : ""}`;
  if (record.type === "purchase") return record.note || "Purchase";
  if (record.type === "expense") return record.category;
  return `Payment from ${record.customer}`;
}

function renderRecord(record) {
  const typeLabel = record.type === "payment" ? "Customer payment" : record.type === "expense" ? "Expense" : record.type;
  const detail = [
    formatDate(record.date),
    record.method || "",
    record.type === "expense" ? record.category : "",
    record.type === "sale" ? `Cost ${money(estimatedSaleCost(record.amount))}` : "",
    record.type === "sale" ? `Profit ${money(record.amount - estimatedSaleCost(record.amount))}` : "",
    record.type === "sale" && record.paid < record.amount ? `Due ${money(record.amount - record.paid)}` : "",
    record.note && record.type !== "purchase" ? record.note : ""
  ].filter(Boolean).join(" · ");
  const amountLabel = record.type === "sale" && record.paid < record.amount
    ? `Sale ${money(record.amount)}`
    : money(record.amount);
  const signedClass = record.type === "payment" ? " positive" : "";
  const signedAmount = record.type === "payment" ? `+${amountLabel}` : amountLabel;
  const icon = record.type === "sale" ? "↗" : record.type === "purchase" || record.type === "expense" ? "↙" : "✓";
  return `<article class="record-row">
    <div class="record-main"><span class="record-icon ${record.type}" aria-hidden="true">${icon}</span>
      <div class="record-description"><strong>${safeText(recordLabel(record))}</strong><small>${safeText(typeLabel)}${detail ? ` · ${safeText(detail)}` : ""}</small></div>
    </div>
    <div class="record-amount${signedClass}"><strong>${safeText(signedAmount)}</strong><small>${record.type === "sale" && record.paid < record.amount ? `Received ${money(record.paid)}` : ""}</small></div>
    <button class="delete-button" type="button" data-delete-id="${safeText(record.id)}" aria-label="Delete ${safeText(recordLabel(record))}" title="Delete record">×</button>
  </article>`;
}

function renderEmpty(title, description) {
  return `<div class="empty-state"><strong>${title}</strong><span>${description}</span></div>`;
}

function renderDashboard() {
  const today = localDate();
  const selectedMonth = $("#month-input").value || today.slice(0, 7);
  const monthRecords = records.filter((record) => record.date.startsWith(selectedMonth));
  const monthSales = monthRecords.filter((record) => record.type === "sale");
  const monthExpenses = monthRecords.filter((record) => record.type === "expense");
  const monthGrossProfit = monthSales.reduce((sum, record) => sum + record.amount - estimatedSaleCost(record.amount), 0);
  const expensesByCategory = new Map(EXPENSE_CATEGORIES.map((category) => [category, 0]));
  for (const expense of monthExpenses) {
    expensesByCategory.set(expense.category, (expensesByCategory.get(expense.category) || 0) + expense.amount);
  }
  $("#month-label").textContent = new Intl.DateTimeFormat("en-KW", { month: "long", year: "numeric" })
    .format(new Date(`${selectedMonth}-15T12:00:00`));
  $("#month-gross-profit").textContent = money(monthGrossProfit);
  $("#month-expense-total").textContent = money(monthExpenses.reduce((sum, record) => sum + record.amount, 0));
  $("#monthly-expense-list").innerHTML = monthExpenses.length
    ? EXPENSE_CATEGORIES.filter((category) => expensesByCategory.get(category) > 0).map((category) =>
      `<div class="method-total"><strong>${safeText(category)}</strong><span>${money(expensesByCategory.get(category))}</span></div>`
    ).join("")
    : renderEmpty("No expenses this month.", "Add salary, rent, repairs, bills, meals, or another expense.");
  const todaysRecords = records.filter((record) => record.date === today);
  const sales = todaysRecords.filter((record) => record.type === "sale");
  const purchases = todaysRecords.filter((record) => record.type === "purchase");
  const collected = todaysRecords
    .filter((record) => record.type === "payment")
    .reduce((sum, record) => sum + record.amount, 0) +
    sales.reduce((sum, record) => sum + (record.paid || 0), 0);
  const dailyProfit = sales.reduce((sum, record) => sum + record.amount - estimatedSaleCost(record.amount), 0);
  const methodTotals = new Map(METHODS.map((method) => [method, { incoming: 0, outgoing: 0 }]));
  let unassignedIncoming = 0;
  for (const record of todaysRecords) {
    const incoming = record.type === "sale" ? record.paid || 0 : record.type === "payment" ? record.amount : 0;
    if (incoming > 0) {
      if (methodTotals.has(record.method)) methodTotals.get(record.method).incoming += incoming;
      else unassignedIncoming += incoming;
    }
    if ((record.type === "purchase" || record.type === "expense") && methodTotals.has(record.method)) {
      methodTotals.get(record.method).outgoing += record.amount;
    }
  }
  const balances = getCustomerBalances();
  const totalDue = balances.reduce((sum, customer) => sum + customer.due, 0);
  $("#today-label").textContent = new Intl.DateTimeFormat("en-KW", { weekday: "long", month: "long", year: "numeric" }).format(new Date());
  $("#day-number").textContent = new Intl.DateTimeFormat("en-KW", { day: "2-digit" }).format(new Date());
  $("#month-name").textContent = new Intl.DateTimeFormat("en-KW", { month: "short" }).format(new Date());
  $("#today-sales").textContent = money(sales.reduce((sum, record) => sum + record.amount, 0));
  $("#today-purchases").textContent = money(purchases.reduce((sum, record) => sum + record.amount, 0));
  $("#today-collected").textContent = money(collected);
  $("#today-profit").textContent = money(dailyProfit);
  $("#today-profit-detail").textContent = "Estimated at 35% of sales";
  $("#total-due").textContent = money(totalDue);
  $("#today-sales-count").textContent = `${sales.length} ${sales.length === 1 ? "sale" : "sales"}`;
  $("#today-purchases-count").textContent = `${purchases.length} ${purchases.length === 1 ? "purchase" : "purchases"}`;
  $("#due-customer-count").textContent = `Across ${balances.length} ${balances.length === 1 ? "customer" : "customers"}`;
  $("#customer-tab-count").textContent = String(balances.length);
  $("#payment-method-totals").innerHTML = METHODS.map((method) => {
    const totals = methodTotals.get(method);
    return `<div class="method-total"><strong>${safeText(method)}</strong><span>${money(totals.incoming)}</span><span>${money(totals.outgoing)}</span></div>`;
  }).join("") + (unassignedIncoming
    ? `<div class="method-total unassigned-method"><strong>Unassigned</strong><span>${money(unassignedIncoming)}</span><span>${money(0)}</span></div>`
    : "");
  const latest = [...records].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  $("#recent-list").innerHTML = latest.length ? latest.map(renderRecord).join("") : renderEmpty("A fresh start.", "Add your first sale or purchase to see it here.");
}

function renderRecords() {
  const filter = $("#record-filter").value;
  const filtered = [...records]
    .filter((record) => filter === "all" || record.type === filter)
    .sort((a, b) => b.date.localeCompare(a.date));
  $("#all-records-list").innerHTML = filtered.length
    ? filtered.map(renderRecord).join("")
    : renderEmpty("Nothing to show.", "Your records will appear here.");
}

function renderCustomers() {
  const customers = getCustomerBalances();
  $("#customer-list").innerHTML = customers.length ? customers.map((customer) => {
    const initials = customer.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    return `<article class="customer-card">
      <div class="customer-identity"><span class="avatar" aria-hidden="true">${safeText(initials)}</span><div><strong>${safeText(customer.name)}</strong><small>${customer.sales} ${customer.sales === 1 ? "sale" : "sales"} · outstanding</small></div></div>
      <div class="customer-balance"><strong>${money(customer.due)}</strong><button type="button" data-collect-customer="${safeText(customer.name)}">Record payment</button></div>
    </article>`;
  }).join("") : renderEmpty("No customer dues.", "Unpaid sale balances will show up here.");
}

function render() {
  renderDashboard();
  renderRecords();
  renderCustomers();
}

function setView(view) {
  currentView = view;
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.view === view));
  $("#overview-view").hidden = view !== "overview";
  $("#records-view").hidden = view !== "records";
  $("#customers-view").hidden = view !== "customers";
  if (view === "records") renderRecords();
}

function showEntry(type, customer = "") {
  form.reset();
  $("#entry-type").value = type;
  dateInput.value = localDate();
  $("#form-hint").textContent = "";
  $("#customer-input").value = customer;
  const isPayment = type === "payment";
  const isSale = type === "sale";
  const isExpense = type === "expense";
  $("#form-eyebrow").textContent = isPayment ? "CUSTOMER PAYMENT" : isSale ? "MONEY IN" : isExpense ? "BUSINESS EXPENSE" : "MONEY OUT";
  $("#form-title").textContent = isPayment ? "Record a payment" : isSale ? "Record a sale" : isExpense ? "Add an expense" : "Add a purchase";
  $("#customer-field").hidden = !isSale && !isPayment;
  $("#customer-input").required = isSale || isPayment;
  $("#amount-caption").textContent = isPayment ? "Payment amount (KWD)" : isSale ? "Sale price (KWD)" : isExpense ? "Expense amount (KWD)" : "Purchase total (KWD)";
  $("#paid-field").hidden = !isSale;
  paidInput.required = isSale;
  paidInput.value = isSale ? "" : "";
  $("#sale-estimate").hidden = !isSale;
  updateSaleEstimate();
  $("#expense-category-field").hidden = !isExpense;
  $("#expense-category-input").required = isExpense;
  $("#method-field").hidden = isSale;
  methodInput.required = !isSale;
  methodInput.disabled = isSale;
  $("#expense-category-input").value = "";
  $("#form-hint").textContent = isSale ? "Enter the sale price and amount received. Estimated cost is 65% and estimated profit is 35% of the sale price." :
    isPayment ? "This amount will reduce the selected customer's outstanding balance." :
    isExpense ? "Record a business expense. It is reported separately from estimated sales profit." :
    "Record the full amount paid for this purchase.";
  recordDialog.showModal();
  (isSale || isPayment ? $("#customer-input") : isExpense ? $("#expense-category-input") : amountInput).focus();
}

function closeDialogs() {
  document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
}

function addRecord(event) {
  event.preventDefault();
  const type = $("#entry-type").value;
  const amount = Math.round(Number(amountInput.value) * 1000) / 1000;
  const paid = type === "sale" ? Math.round(Number(paidInput.value) * 1000) / 1000 : type === "purchase" ? amount : 0;
  const cost = type === "sale" ? estimatedSaleCost(amount) : null;
  const customer = $("#customer-input").value.trim();
  const method = methodInput.value;
  const category = $("#expense-category-input").value;
  const date = dateInput.value;
  const note = $("#note-input").value.trim();
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(paid) || paid < 0 || paid > amount ||
      (type === "sale" && (!Number.isFinite(cost) || cost <= 0))) {
    $("#form-hint").textContent = "Enter a sale price greater than zero, and make sure received now is between zero and the sale price.";
    return;
  }
  const needsMethod = type !== "sale" || paid > 0;
  if ((needsMethod && !METHODS.includes(method)) || !date ||
      ((type === "sale" || type === "payment") && !customer) ||
      (type === "expense" && !EXPENSE_CATEGORIES.includes(category))) {
    $("#form-hint").textContent = "Please complete the customer, expense category, date, and payment method.";
    return;
  }
  if (type === "payment") {
    const customerBalance = getCustomerBalances().find((item) => item.name.toLocaleLowerCase() === customer.toLocaleLowerCase());
    if (!customerBalance || amount > customerBalance.due) {
      $("#form-hint").textContent = customerBalance
        ? `Payment cannot be more than the balance due (${money(customerBalance.due)}).`
        : "This customer does not have an outstanding balance.";
      return;
    }
  }
  records.push({
    id: crypto.randomUUID(),
    type,
    amount,
    paid,
    ...(type === "sale" ? { cost } : {}),
    ...(type === "expense" ? { category } : {}),
    customer,
    method,
    date,
    note
  });
  saveRecords();
  render();
  closeDialogs();
  if (type === "payment") setView("customers");
}

function exportBackup() {
  const backup = new Blob([JSON.stringify({ app: "daybook", version: 1, exportedAt: new Date().toISOString(), records }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(backup);
  const link = document.createElement("a");
  link.href = url;
  link.download = `daybook-backup-${localDate()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

async function restoreBackup(file) {
  const parsed = JSON.parse(await file.text());
  if (parsed.app !== "daybook" || parsed.version !== 1 || !Array.isArray(parsed.records)) {
    throw new Error("This file is not a supported Daybook backup.");
  }
  const previous = records;
  records = parsed.records;
  try {
    const serialized = JSON.stringify(records);
    const validated = JSON.parse(serialized);
    if (validated.some((item) =>
      !item || typeof item.id !== "string" ||
      !["sale", "purchase", "payment", "expense"].includes(item.type) ||
      !Number.isFinite(item.amount) || item.amount <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
      (item.type === "sale" && (!Number.isFinite(item.paid) || item.paid < 0 || item.paid > item.amount)) ||
      (item.type === "sale" && item.cost !== undefined && (!Number.isFinite(item.cost) || item.cost < 0)) ||
      (item.type === "expense" && !EXPENSE_CATEGORIES.includes(item.category)) ||
      (item.type !== "purchase" && typeof item.customer !== "string") ||
      (item.type !== "sale" && !METHODS.includes(item.method)) ||
      (item.method && !METHODS.includes(item.method))
    )) throw new Error("One or more records in this backup are invalid.");
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (error) {
    records = previous;
    throw error;
  }
  render();
}

document.querySelectorAll("[data-new-type]").forEach((button) => {
  button.addEventListener("click", () => showEntry(button.dataset.newType));
});
document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});
document.querySelectorAll("[data-open-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.openView));
});
document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", closeDialogs);
});
form.addEventListener("submit", addRecord);
$("#record-filter").addEventListener("change", renderRecords);
$("#month-input").addEventListener("change", renderDashboard);
$("#export-button").addEventListener("click", exportBackup);
$("#import-file").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    await restoreBackup(file);
    $("#storage-notice").hidden = true;
    alert("Backup restored successfully.");
  } catch (error) {
    alert(error instanceof Error ? error.message : "Could not restore this backup.");
  } finally {
    event.target.value = "";
  }
});
document.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");
  if (deleteButton) {
    $("#delete-id").value = deleteButton.dataset.deleteId;
    confirmDialog.showModal();
    return;
  }
  const paymentButton = event.target.closest("[data-collect-customer]");
  if (paymentButton) showEntry("payment", paymentButton.dataset.collectCustomer);
});
$("#confirm-form").addEventListener("submit", (event) => {
  event.preventDefault();
  records = records.filter((record) => record.id !== $("#delete-id").value);
  saveRecords();
  render();
  confirmDialog.close();
});
amountInput.addEventListener("input", () => {
  if ($("#entry-type").value === "sale") updateSaleEstimate();
  if ($("#entry-type").value === "sale" && Number(paidInput.value) > Number(amountInput.value)) {
    paidInput.setCustomValidity("Received amount cannot be higher than the sale total.");
  } else paidInput.setCustomValidity("");
});
paidInput.addEventListener("input", () => {
  paidInput.setCustomValidity(Number(paidInput.value) > Number(amountInput.value)
    ? "Received amount cannot be higher than the sale total."
    : "");
  if ($("#entry-type").value === "sale") {
    methodInput.required = Number(paidInput.value) > 0;
    methodInput.disabled = Number(paidInput.value) === 0;
    $("#method-field").hidden = methodInput.disabled;
    if (methodInput.disabled) methodInput.value = "";
  }
});
document.querySelector(".brand").addEventListener("click", (event) => {
  event.preventDefault();
  setView("overview");
});

dateInput.value = localDate();
$("#month-input").value = localDate().slice(0, 7);
try {
  records = loadRecords();
} catch (error) {
  $("#storage-error").textContent = error instanceof Error ? error.message : "Saved data could not be read.";
  $("#storage-notice").hidden = false;
}
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}
