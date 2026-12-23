const STORAGE_KEY = "pennywise_transactions";
const THEME_KEY = "pennywise_theme";
const BUDGET_KEY = "pennywise_monthly_budget";

const transactionForm = document.getElementById("transactionForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const transactionList = document.getElementById("transactionList");
const emptyState = document.getElementById("emptyState");
const formHeading = document.getElementById("formHeading");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEditButton");
const formStatus = document.getElementById("formStatus");

let transactions = loadTransactions();
let editingId = null;

function loadTransactions() {
  try {
    const savedTransactions = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(savedTransactions) ? savedTransactions : [];
  } catch (error) {
    console.error("Could not read saved transactions:", error);
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (error) {
    alert("Your browser could not save the data. Please check your browser storage settings.");
  }
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(value);
}

function formatDate(dateString) {
  if (!dateString) return "";
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function updateSummary() {
  const totalIncome = transactions
    .filter((transaction) => transaction.type === "income")
    .reduce((total, transaction) => total + transaction.amount, 0);

  const totalExpenses = transactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((total, transaction) => total + transaction.amount, 0);

  document.getElementById("totalIncome").textContent = formatCurrency(totalIncome);
  document.getElementById("totalExpenses").textContent = formatCurrency(totalExpenses);
  document.getElementById("currentBalance").textContent = formatCurrency(totalIncome - totalExpenses);
}

function getFilteredTransactions() {
  const searchText = document.getElementById("searchInput").value.trim().toLowerCase();
  const selectedType = document.getElementById("filterType").value;
  const selectedCategory = document.getElementById("filterCategory").value;

  return [...transactions]
    .filter((transaction) => {
      const matchesSearch = transaction.description.toLowerCase().includes(searchText);
      const matchesType = selectedType === "all" || transaction.type === selectedType;
      const matchesCategory = selectedCategory === "all" || transaction.category === selectedCategory;
      return matchesSearch && matchesType && matchesCategory;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

function renderTransactions() {
  const filteredTransactions = getFilteredTransactions();
  transactionList.innerHTML = "";

  if (filteredTransactions.length === 0) {
    const hasTransactions = transactions.length > 0;
    emptyState.querySelector("h3").textContent = hasTransactions ? "No matching transactions" : "No transactions yet";
    emptyState.querySelector("p").textContent = hasTransactions
      ? "Try changing your search or filters."
      : "Add your first income or expense to get started.";
    transactionList.appendChild(emptyState);
  } else {
    filteredTransactions.forEach((transaction) => {
      const item = document.createElement("article");
      item.className = "transaction-item";

      const symbol = document.createElement("span");
      symbol.className = `transaction-symbol ${transaction.type}`;
      symbol.textContent = transaction.type === "income" ? "↗" : "↘";
      symbol.setAttribute("aria-hidden", "true");

      const info = document.createElement("div");
      info.className = "transaction-info";

      const name = document.createElement("p");
      name.className = "transaction-name";
      name.textContent = transaction.description;

      const meta = document.createElement("p");
      meta.className = "transaction-meta";
      meta.textContent = `${transaction.category} · ${formatDate(transaction.date)}`;
      info.append(name, meta);

      const right = document.createElement("div");
      right.className = "transaction-right";

      const amount = document.createElement("p");
      amount.className = `transaction-amount ${transaction.type}`;
      amount.textContent = `${transaction.type === "income" ? "+" : "−"}${formatCurrency(transaction.amount)}`;

      const actions = document.createElement("div");
      actions.className = "item-actions";

      const editButton = document.createElement("button");
      editButton.className = "item-action";
      editButton.type = "button";
      editButton.textContent = "✎";
      editButton.title = `Edit ${transaction.description}`;
      editButton.setAttribute("aria-label", `Edit ${transaction.description}`);
      editButton.addEventListener("click", () => startEditing(transaction.id));

      const deleteButton = document.createElement("button");
      deleteButton.className = "item-action delete";
      deleteButton.type = "button";
      deleteButton.textContent = "×";
      deleteButton.title = `Delete ${transaction.description}`;
      deleteButton.setAttribute("aria-label", `Delete ${transaction.description}`);
      deleteButton.addEventListener("click", () => deleteTransaction(transaction.id));

      actions.append(editButton, deleteButton);
      right.append(amount, actions);
      item.append(symbol, info, right);
      transactionList.appendChild(item);
    });
  }

  document.getElementById("resultCount").textContent =
    `${filteredTransactions.length} ${filteredTransactions.length === 1 ? "transaction" : "transactions"}`;
}

function renderCategorySummary() {
  const categorySummary = document.getElementById("categorySummary");
  const expenses = transactions.filter((transaction) => transaction.type === "expense");
  const totals = expenses.reduce((result, transaction) => {
    result[transaction.category] = (result[transaction.category] || 0) + transaction.amount;
    return result;
  }, {});
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  categorySummary.innerHTML = "";

  if (entries.length === 0) {
    const message = document.createElement("p");
    message.className = "category-empty";
    message.textContent = "Your expense categories will appear here after you add expenses.";
    categorySummary.appendChild(message);
    return;
  }

  const highestAmount = entries[0][1];
  entries.forEach(([category, amount]) => {
    const item = document.createElement("div");
    item.className = "category-item";

    const top = document.createElement("div");
    top.className = "category-item-top";
    const categoryName = document.createElement("span");
    categoryName.textContent = category;
    const categoryAmount = document.createElement("span");
    categoryAmount.textContent = formatCurrency(amount);
    top.append(categoryName, categoryAmount);

    const track = document.createElement("div");
    track.className = "category-track";
    const fill = document.createElement("div");
    fill.className = "category-fill";
    fill.style.width = `${(amount / highestAmount) * 100}%`;
    track.appendChild(fill);
    item.append(top, track);
    categorySummary.appendChild(item);
  });
}

function clearErrors() {
  document.getElementById("descriptionError").textContent = "";
  document.getElementById("amountError").textContent = "";
  document.getElementById("dateError").textContent = "";
}

function validateForm() {
  clearErrors();
  let isValid = true;
  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);

  if (!description) {
    document.getElementById("descriptionError").textContent = "Please enter a description.";
    isValid = false;
  }
  if (!amountInput.value || !Number.isFinite(amount) || amount <= 0) {
    document.getElementById("amountError").textContent = "Enter an amount greater than zero.";
    isValid = false;
  }
  if (!dateInput.value) {
    document.getElementById("dateError").textContent = "Please select a date.";
    isValid = false;
  }
  return isValid;
}

function resetForm() {
  transactionForm.reset();
  dateInput.value = new Date().toISOString().slice(0, 10);
  editingId = null;
  formHeading.textContent = "Add transaction";
  submitButton.textContent = "Add transaction";
  cancelEditButton.hidden = true;
  formStatus.textContent = "";
  clearErrors();
}

function renderBudget() {
  const budget = Number(localStorage.getItem(BUDGET_KEY)) || 0;
  const currentMonth = new Date().toISOString().slice(0, 7);
  const spent = transactions
    .filter((transaction) => transaction.type === "expense" && transaction.date.startsWith(currentMonth))
    .reduce((total, transaction) => total + transaction.amount, 0);
  const remaining = budget - spent;
  const percentage = budget > 0 ? (spent / budget) * 100 : 0;

  document.getElementById("monthlyBudget").value = budget || "";
  document.getElementById("budgetSpent").textContent = `Spent this month: ${formatCurrency(spent)}`;
  document.getElementById("budgetRemaining").textContent = budget > 0
    ? `${remaining >= 0 ? "Remaining: " : "Over budget: "}${formatCurrency(Math.abs(remaining))}`
    : "Set a budget to start";
  document.getElementById("budgetFill").style.width = `${Math.min(percentage, 100)}%`;
  document.getElementById("budgetTrack").setAttribute("aria-valuenow", String(Math.min(Math.round(percentage), 100)));
  document.getElementById("budgetTrack").classList.toggle("over-budget", percentage > 100);

  const message = document.getElementById("budgetMessage");
  if (budget <= 0) {
    message.textContent = "Enter a monthly limit to track your spending.";
  } else if (percentage > 100) {
    message.textContent = `You have crossed your budget by ${formatCurrency(spent - budget)}.`;
  } else if (percentage >= 80) {
    message.textContent = `You have used ${Math.round(percentage)}% of your monthly budget. Spend carefully.`;
  } else {
    message.textContent = `You have used ${Math.round(percentage)}% of your monthly budget.`;
  }
}

function renderAll() {
  updateSummary();
  renderTransactions();
  renderCategorySummary();
  renderBudget();
}

transactionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formStatus.textContent = "";

  if (!validateForm()) return;

  const transactionData = {
    description: descriptionInput.value.trim(),
    amount: Number(Number(amountInput.value).toFixed(2)),
    type: typeInput.value,
    category: categoryInput.value,
    date: dateInput.value
  };

  if (editingId) {
    transactions = transactions.map((transaction) =>
      transaction.id === editingId ? { ...transaction, ...transactionData } : transaction
    );
    formStatus.textContent = "Transaction updated successfully.";
  } else {
    transactions.push({
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      ...transactionData,
      createdAt: Date.now()
    });
    formStatus.textContent = "Transaction added successfully.";
  }

  saveTransactions();
  renderAll();
  resetForm();
  document.getElementById("formPanel").scrollIntoView({ behavior: "smooth", block: "nearest" });
});

function startEditing(id) {
  const transaction = transactions.find((item) => item.id === id);
  if (!transaction) return;

  editingId = id;
  descriptionInput.value = transaction.description;
  amountInput.value = transaction.amount;
  typeInput.value = transaction.type;
  categoryInput.value = transaction.category;
  dateInput.value = transaction.date;
  formHeading.textContent = "Edit transaction";
  submitButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  formStatus.textContent = "Editing selected transaction.";
  document.getElementById("formPanel").scrollIntoView({ behavior: "smooth", block: "start" });
  descriptionInput.focus();
}

function deleteTransaction(id) {
  const transaction = transactions.find((item) => item.id === id);
  if (!transaction) return;

  if (!confirm(`Delete "${transaction.description}"?`)) return;
  transactions = transactions.filter((item) => item.id !== id);
  saveTransactions();
  if (editingId === id) resetForm();
  renderAll();
}

cancelEditButton.addEventListener("click", resetForm);

["searchInput", "filterType", "filterCategory"].forEach((id) => {
  document.getElementById(id).addEventListener("input", renderTransactions);
});

document.getElementById("addTransactionButton").addEventListener("click", () => {
  document.getElementById("formPanel").scrollIntoView({ behavior: "smooth", block: "start" });
  descriptionInput.focus();
});

document.getElementById("exportButton").addEventListener("click", () => {
  if (transactions.length === 0) {
    alert("There are no transactions to export yet.");
    return;
  }

  const headers = ["Description", "Amount", "Type", "Category", "Date"];
  const rows = transactions.map((transaction) => [
    transaction.description,
    transaction.amount,
    transaction.type,
    transaction.category,
    transaction.date
  ]);
  const csvCell = (value) => `"${String(value).replace(/"/g, '""')}"`;
  const csvContent = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const file = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pennywise-transactions.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});



document.getElementById("budgetForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const budget = Number(document.getElementById("monthlyBudget").value);
  if (!Number.isFinite(budget) || budget <= 0) {
    alert("Please enter a budget greater than zero.");
    return;
  }
  localStorage.setItem(BUDGET_KEY, String(budget));
  renderBudget();
  document.getElementById("budgetMessage").textContent = "Monthly budget saved successfully.";
});

document.getElementById("backupButton").addEventListener("click", () => {
  const backupData = {
    app: "PennyWise",
    version: 1,
    exportedAt: new Date().toISOString(),
    transactions,
    monthlyBudget: Number(localStorage.getItem(BUDGET_KEY)) || 0
  };
  const file = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `pennywise-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

const restoreInput = document.getElementById("restoreInput");
document.getElementById("restoreButton").addEventListener("click", () => restoreInput.click());
restoreInput.addEventListener("change", async () => {
  const file = restoreInput.files[0];
  if (!file) return;
  try {
    const backupData = JSON.parse(await file.text());
    if (!backupData || backupData.app !== "PennyWise" || !Array.isArray(backupData.transactions)) {
      throw new Error("This file is not a valid PennyWise backup.");
    }
    const validTransactions = backupData.transactions.every((item) =>
      item && typeof item.description === "string" && Number.isFinite(Number(item.amount)) &&
      Number(item.amount) > 0 && ["income", "expense"].includes(item.type) &&
      typeof item.category === "string" && typeof item.date === "string"
    );
    if (!validTransactions) throw new Error("The backup contains invalid transaction data.");
    if (!confirm("Restore this backup? Current transactions will be replaced.")) return;
    transactions = backupData.transactions.map((item) => ({
      ...item,
      amount: Number(item.amount),
      id: item.id || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      createdAt: item.createdAt || Date.now()
    }));
    saveTransactions();
    if (Number.isFinite(Number(backupData.monthlyBudget)) && Number(backupData.monthlyBudget) > 0) {
      localStorage.setItem(BUDGET_KEY, String(Number(backupData.monthlyBudget)));
    } else {
      localStorage.removeItem(BUDGET_KEY);
    }
    resetForm();
    renderAll();
    alert("Backup restored successfully.");
  } catch (error) {
    alert(`Could not restore backup: ${error.message}`);
  } finally {
    restoreInput.value = "";
  }
});

const themeToggle = document.getElementById("themeToggle");
function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  themeToggle.textContent = theme === "dark" ? "☀" : "☾";
  themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
}
const savedTheme = localStorage.getItem(THEME_KEY) || "light";
applyTheme(savedTheme);
themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("dark") ? "light" : "dark";
  localStorage.setItem(THEME_KEY, nextTheme);
  applyTheme(nextTheme);
});

document.getElementById("todayLabel").textContent = new Date().toLocaleDateString("en-IN", {
  weekday: "short", day: "numeric", month: "short", year: "numeric"
});
dateInput.value = new Date().toISOString().slice(0, 10);
renderAll();
