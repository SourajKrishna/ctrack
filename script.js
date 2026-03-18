(() => {
  const STORAGE_KEY = "ctrack_transactions_v1";

  const MODES = {
    INCOME: "income",
    EXPENSE: "expense"
  };

  const state = {
    mode: MODES.INCOME,
    transactions: []
  };

  const elements = {
    balanceValue: document.getElementById("balanceValue"),
    incomeValue: document.getElementById("incomeValue"),
    expenseValue: document.getElementById("expenseValue"),
    incomeModeBtn: document.getElementById("incomeModeBtn"),
    expenseModeBtn: document.getElementById("expenseModeBtn"),
    transactionForm: document.getElementById("transactionForm"),
    amountInput: document.getElementById("amountInput"),
    noteInput: document.getElementById("noteInput"),
    submitBtn: document.getElementById("submitBtn"),
    transactionList: document.getElementById("transactionList"),
    transactionCount: document.getElementById("transactionCount"),
    emptyState: document.getElementById("emptyState"),
    toastRoot: document.getElementById("toastRoot")
  };

  const requiredNodeKeys = [
    "balanceValue",
    "incomeValue",
    "expenseValue",
    "incomeModeBtn",
    "expenseModeBtn",
    "transactionForm",
    "amountInput",
    "noteInput",
    "submitBtn",
    "transactionList",
    "transactionCount",
    "emptyState",
    "toastRoot"
  ];

  if (requiredNodeKeys.some((key) => !elements[key])) {
    return;
  }

  const currencyFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  });

  const dateFormatter = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });

  const formatCurrency = (value) => currencyFormatter.format(value);

  const formatDate = (timestamp) => dateFormatter.format(new Date(timestamp));

  const sanitizeText = (value) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const hapticPulse = (duration = 10) => {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(duration);
    }
  };

  const normalizeTransaction = (entry) => {
    const type = entry?.type;
    const amount = Number(entry?.amount);
    const date = Number(entry?.date);

    if ((type !== MODES.INCOME && type !== MODES.EXPENSE) || !Number.isFinite(amount) || amount <= 0) {
      return null;
    }

    return {
      id: String(entry?.id || `${Date.now()}_${Math.random().toString(16).slice(2)}`),
      type,
      amount,
      note: typeof entry?.note === "string" ? entry.note : "",
      date: Number.isFinite(date) ? date : Date.now()
    };
  };

  const saveToLocalStorage = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
  };

  const loadFromLocalStorage = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state.transactions = [];
        return;
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        state.transactions = [];
        return;
      }

      state.transactions = parsed
        .map(normalizeTransaction)
        .filter((entry) => entry !== null)
        .sort((a, b) => b.date - a.date);
    } catch (error) {
      state.transactions = [];
    }
  };

  const calculateTotals = () =>
    state.transactions.reduce(
      (totals, transaction) => {
        if (transaction.type === MODES.INCOME) {
          totals.totalIncome += transaction.amount;
        } else {
          totals.totalExpense += transaction.amount;
        }

        totals.balance = totals.totalIncome - totals.totalExpense;
        return totals;
      },
      {
        totalIncome: 0,
        totalExpense: 0,
        balance: 0
      }
    );

  const showToast = (message, variant = "success") => {
    const toastElement = document.createElement("div");
    toastElement.className = `toast ${variant}`;
    toastElement.textContent = message;
    elements.toastRoot.appendChild(toastElement);

    requestAnimationFrame(() => {
      toastElement.classList.add("show");
    });

    setTimeout(() => {
      toastElement.classList.remove("show");
      setTimeout(() => {
        toastElement.remove();
      }, 220);
    }, 1800);
  };

  const buildTransactionItem = (transaction) => {
    const listItem = document.createElement("li");
    listItem.className = `tx-item ${transaction.type}`;

    const fallbackNote = transaction.type === MODES.INCOME ? "Income" : "Expense";
    const sign = transaction.type === MODES.INCOME ? "+" : "−";

    listItem.innerHTML = `
      <div class="tx-left">
        <p class="tx-note">${sanitizeText(transaction.note || fallbackNote)}</p>
        <p class="tx-date">${formatDate(transaction.date)}</p>
      </div>
      <div class="tx-right">
        <p class="tx-amount">${sign}${formatCurrency(transaction.amount)}</p>
        <p class="tx-type">${transaction.type}</p>
        <button class="delete-btn" type="button" data-delete-id="${transaction.id}" aria-label="Delete transaction">Delete</button>
      </div>
    `;

    return listItem;
  };

  const renderSummary = (totals, animate = false) => {
    elements.incomeValue.textContent = formatCurrency(totals.totalIncome);
    elements.expenseValue.textContent = formatCurrency(totals.totalExpense);
    elements.balanceValue.textContent = formatCurrency(totals.balance);

    elements.balanceValue.classList.remove("positive", "negative", "neutral");
    if (totals.balance > 0) {
      elements.balanceValue.classList.add("positive");
    } else if (totals.balance < 0) {
      elements.balanceValue.classList.add("negative");
    } else {
      elements.balanceValue.classList.add("neutral");
    }

    if (animate) {
      elements.balanceValue.classList.remove("pop");
      void elements.balanceValue.offsetWidth;
      elements.balanceValue.classList.add("pop");
    }
  };

  const renderTransactions = () => {
    elements.transactionList.innerHTML = "";

    const total = state.transactions.length;
    elements.transactionCount.textContent = String(total);

    if (total === 0) {
      elements.emptyState.hidden = false;
      return;
    }

    elements.emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    state.transactions.forEach((transaction) => {
      fragment.appendChild(buildTransactionItem(transaction));
    });
    elements.transactionList.appendChild(fragment);
  };

  const updateUI = (animate = false) => {
    const totals = calculateTotals();
    renderSummary(totals, animate);
    renderTransactions();
  };

  const setMode = (nextMode, animate = true) => {
    if (nextMode !== MODES.INCOME && nextMode !== MODES.EXPENSE) {
      return;
    }

    state.mode = nextMode;
    document.body.dataset.mode = nextMode;

    const isIncome = nextMode === MODES.INCOME;
    elements.incomeModeBtn.classList.toggle("active", isIncome);
    elements.expenseModeBtn.classList.toggle("active", !isIncome);
    elements.incomeModeBtn.setAttribute("aria-selected", String(isIncome));
    elements.expenseModeBtn.setAttribute("aria-selected", String(!isIncome));

    elements.submitBtn.textContent = isIncome ? "Add Income" : "Add Expense";

    if (animate) {
      elements.transactionForm.classList.remove("mode-flash");
      void elements.transactionForm.offsetWidth;
      elements.transactionForm.classList.add("mode-flash");
      hapticPulse(8);
    }
  };

  const addTransaction = (amount, note) => {
    const transaction = {
      id:
        typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(16).slice(2)}`,
      type: state.mode,
      amount,
      note,
      date: Date.now()
    };

    state.transactions.unshift(transaction);
    saveToLocalStorage();
    updateUI(true);

    showToast("Added successfully", "success");
    hapticPulse(12);
  };

  const deleteTransaction = (transactionId) => {
    const index = state.transactions.findIndex((entry) => entry.id === transactionId);
    if (index < 0) {
      return;
    }

    const confirmed = window.confirm("Delete this entry?");
    if (!confirmed) {
      return;
    }

    state.transactions.splice(index, 1);
    saveToLocalStorage();
    updateUI(true);

    showToast("Deleted", "success");
    hapticPulse(10);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const amountText = elements.amountInput.value.trim();
    const note = elements.noteInput.value.trim();
    const amount = Number.parseFloat(amountText);

    if (!amountText) {
      showToast("Amount is required", "error");
      elements.amountInput.focus();
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter amount greater than 0", "error");
      elements.amountInput.focus();
      return;
    }

    addTransaction(amount, note);
    elements.transactionForm.reset();
    elements.amountInput.focus();
  };

  const handleModeSwitch = (event) => {
    const button = event.target.closest(".mode-btn");
    if (!button) {
      return;
    }

    setMode(button.dataset.mode, true);
  };

  const handleDeleteClick = (event) => {
    const button = event.target.closest("[data-delete-id]");
    if (!button) {
      return;
    }

    deleteTransaction(button.dataset.deleteId);
  };

  const initialize = () => {
    loadFromLocalStorage();
    setMode(state.mode, false);
    updateUI(false);

    elements.transactionForm.addEventListener("submit", handleSubmit);
    elements.incomeModeBtn.addEventListener("click", handleModeSwitch);
    elements.expenseModeBtn.addEventListener("click", handleModeSwitch);
    elements.transactionList.addEventListener("click", handleDeleteClick);
  };

  initialize();
})();
