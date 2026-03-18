(() => {
  const STORAGE_KEY = "ctrack_transactions_v1";

  const TYPE_FILTERS = {
    ALL: "all",
    INCOME: "income",
    EXPENSE: "expense"
  };

  const RANGE_FILTERS = {
    ALL_TIME: "all-time",
    CURRENT_MONTH: "current-month"
  };

  const defaults = {
    incomeSource: "Salary",
    incomeReceive: "Bank Transfer",
    expenseCategory: "Other"
  };

  const colors = {
    text: [34, 34, 34],
    muted: [107, 114, 128],
    card: [245, 245, 245],
    cardBorder: [232, 235, 240],
    income: [34, 197, 94],
    expense: [239, 68, 68]
  };

  const state = {
    transactions: [],
    typeFilter: TYPE_FILTERS.ALL,
    rangeFilter: RANGE_FILTERS.ALL_TIME
  };

  const elements = {
    reportTypeSelect: document.getElementById("reportTypeSelect"),
    reportRangeSelect: document.getElementById("reportRangeSelect"),
    exportPdfBtn: document.getElementById("exportPdfBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    reportIncomeValue: document.getElementById("reportIncomeValue"),
    reportExpenseValue: document.getElementById("reportExpenseValue"),
    reportBalanceValue: document.getElementById("reportBalanceValue"),
    previewCount: document.getElementById("previewCount"),
    previewEmpty: document.getElementById("previewEmpty"),
    previewList: document.getElementById("previewList"),
    toastRoot: document.getElementById("toastRoot")
  };

  const requiredNodeKeys = [
    "reportTypeSelect",
    "reportRangeSelect",
    "exportPdfBtn",
    "exportJsonBtn",
    "reportIncomeValue",
    "reportExpenseValue",
    "reportBalanceValue",
    "previewCount",
    "previewEmpty",
    "previewList",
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

  const normalizeTransaction = (entry) => {
    const type = entry?.type;
    if (type !== TYPE_FILTERS.INCOME && type !== TYPE_FILTERS.EXPENSE) {
      return null;
    }

    const amount = Number(entry?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return null;
    }

    const date = Number(entry?.date);

    return {
      id: String(entry?.id || `${Date.now()}_${Math.random().toString(16).slice(2)}`),
      type,
      amount,
      note: typeof entry?.note === "string" ? entry.note : "",
      date: Number.isFinite(date) ? date : Date.now(),
      incomeSource:
        typeof entry?.incomeSource === "string" && entry.incomeSource.trim()
          ? entry.incomeSource.trim()
          : defaults.incomeSource,
      incomeReceive:
        typeof entry?.incomeReceive === "string" && entry.incomeReceive.trim()
          ? entry.incomeReceive.trim()
          : defaults.incomeReceive,
      expenseCategory:
        typeof entry?.expenseCategory === "string" && entry.expenseCategory.trim()
          ? entry.expenseCategory.trim()
          : defaults.expenseCategory,
      essential: Boolean(entry?.essential)
    };
  };

  const loadFromLocalStorage = () => {
    try {
      const rawValue = localStorage.getItem(STORAGE_KEY);
      if (!rawValue) {
        state.transactions = [];
        return;
      }

      const parsed = JSON.parse(rawValue);
      if (!Array.isArray(parsed)) {
        state.transactions = [];
        return;
      }

      state.transactions = parsed
        .map(normalizeTransaction)
        .filter((item) => item !== null)
        .sort((a, b) => b.date - a.date);
    } catch (error) {
      state.transactions = [];
    }
  };

  const isCurrentMonth = (timestamp) => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    return timestamp >= monthStart && timestamp < nextMonthStart;
  };

  const getFilteredTransactions = () =>
    state.transactions.filter((transaction) => {
      const typeMatches =
        state.typeFilter === TYPE_FILTERS.ALL || transaction.type === state.typeFilter;
      const rangeMatches =
        state.rangeFilter === RANGE_FILTERS.ALL_TIME || isCurrentMonth(transaction.date);
      return typeMatches && rangeMatches;
    });

  const calculateTotals = (transactions) =>
    transactions.reduce(
      (totals, transaction) => {
        if (transaction.type === TYPE_FILTERS.INCOME) {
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
    }, 1900);
  };

  const updateSummary = (totals) => {
    elements.reportIncomeValue.textContent = formatCurrency(totals.totalIncome);
    elements.reportExpenseValue.textContent = formatCurrency(totals.totalExpense);
    elements.reportBalanceValue.textContent = formatCurrency(totals.balance);

    elements.reportBalanceValue.classList.remove("positive", "negative", "neutral");
    if (totals.balance > 0) {
      elements.reportBalanceValue.classList.add("positive");
    } else if (totals.balance < 0) {
      elements.reportBalanceValue.classList.add("negative");
    } else {
      elements.reportBalanceValue.classList.add("neutral");
    }
  };

  const buildMetaPills = (transaction) => {
    if (transaction.type === TYPE_FILTERS.INCOME) {
      return `
        <span class="meta-pill income">${sanitizeText(transaction.incomeSource || defaults.incomeSource)}</span>
        <span class="meta-pill income">${sanitizeText(transaction.incomeReceive || defaults.incomeReceive)}</span>
      `;
    }

    const essentialPill = transaction.essential
      ? '<span class="meta-pill expense">Essential</span>'
      : "";

    return `
      <span class="meta-pill expense">${sanitizeText(transaction.expenseCategory || defaults.expenseCategory)}</span>
      ${essentialPill}
    `;
  };

  const buildPreviewItem = (transaction) => {
    const listItem = document.createElement("li");
    listItem.className = `tx-item ${transaction.type}`;

    const fallbackNote = transaction.type === TYPE_FILTERS.INCOME ? "Income" : "Expense";
    const sign = transaction.type === TYPE_FILTERS.INCOME ? "+" : "−";

    listItem.innerHTML = `
      <div class="tx-left">
        <p class="tx-note">${sanitizeText(transaction.note || fallbackNote)}</p>
        <p class="tx-date">${formatDate(transaction.date)}</p>
        <div class="tx-meta">${buildMetaPills(transaction)}</div>
      </div>
      <div class="tx-right">
        <p class="tx-amount">${sign}${formatCurrency(transaction.amount)}</p>
        <p class="tx-type">${transaction.type}</p>
      </div>
    `;

    return listItem;
  };

  const renderPreview = (transactions) => {
    elements.previewList.innerHTML = "";
    elements.previewCount.textContent = String(transactions.length);

    if (transactions.length === 0) {
      elements.previewEmpty.hidden = false;
      return;
    }

    elements.previewEmpty.hidden = true;

    const fragment = document.createDocumentFragment();
    transactions.slice(0, 14).forEach((transaction) => {
      fragment.appendChild(buildPreviewItem(transaction));
    });
    elements.previewList.appendChild(fragment);
  };

  const updateUI = () => {
    const filteredTransactions = getFilteredTransactions();
    const totals = calculateTotals(filteredTransactions);
    updateSummary(totals);
    renderPreview(filteredTransactions);
  };

  const exportAsJson = () => {
    const filteredTransactions = getFilteredTransactions();
    if (filteredTransactions.length === 0) {
      showToast("No data available for this filter", "error");
      return;
    }

    const payload = {
      generatedAt: new Date().toISOString(),
      filter: {
        type: state.typeFilter,
        range: state.rangeFilter
      },
      totals: calculateTotals(filteredTransactions),
      transactions: filteredTransactions
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json"
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `ctrack-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    showToast("JSON backup downloaded", "success");
  };

  const drawSummaryCard = (doc, x, y, width, height, label, value, color) => {
    doc.setFillColor(...colors.card);
    doc.roundedRect(x, y, width, height, 12, 12, "F");

    doc.setDrawColor(...colors.cardBorder);
    doc.roundedRect(x, y, width, height, 12, 12, "S");

    doc.setTextColor(...colors.muted);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(label, x + 12, y + 18);

    doc.setTextColor(...color);
    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text(value, x + 12, y + 43);
  };

  const drawTableHeader = (doc, y) => {
    doc.setFillColor(...colors.card);
    doc.roundedRect(42, y - 13, 511, 24, 8, 8, "F");

    doc.setTextColor(...colors.muted);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Date", 52, y + 2);
    doc.text("Note", 178, y + 2);
    doc.text("Type", 432, y + 2);
    doc.text("Amount", 545, y + 2, { align: "right" });
  };

  const exportAsPdf = () => {
    const filteredTransactions = getFilteredTransactions();
    if (filteredTransactions.length === 0) {
      showToast("No data available for this filter", "error");
      return;
    }

    const jsPdfApi = window.jspdf?.jsPDF;
    if (!jsPdfApi) {
      showToast("PDF engine not available", "error");
      return;
    }

    const doc = new jsPdfApi({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const totals = calculateTotals(filteredTransactions);
    const generatedAt = new Date();

    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    doc.setTextColor(...colors.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("C-TRACK Financial Report", 42, 58);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...colors.muted);
    doc.text(`Generated: ${formatDate(generatedAt.getTime())}`, 42, 77);

    const typeLabel =
      state.typeFilter === TYPE_FILTERS.ALL
        ? "All"
        : state.typeFilter === TYPE_FILTERS.INCOME
          ? "Income"
          : "Expense";

    const rangeLabel =
      state.rangeFilter === RANGE_FILTERS.ALL_TIME ? "All Time" : "Current Month";

    doc.text(`Type: ${typeLabel}  |  Range: ${rangeLabel}`, 42, 93);

    const summaryY = 112;
    const gap = 10;
    const cardWidth = (511 - gap * 2) / 3;

    drawSummaryCard(
      doc,
      42,
      summaryY,
      cardWidth,
      72,
      "Total Income",
      formatCurrency(totals.totalIncome),
      colors.income
    );
    drawSummaryCard(
      doc,
      42 + cardWidth + gap,
      summaryY,
      cardWidth,
      72,
      "Total Expense",
      formatCurrency(totals.totalExpense),
      colors.expense
    );

    const balanceColor =
      totals.balance > 0
        ? colors.income
        : totals.balance < 0
          ? colors.expense
          : colors.text;

    drawSummaryCard(
      doc,
      42 + (cardWidth + gap) * 2,
      summaryY,
      cardWidth,
      72,
      "Balance",
      formatCurrency(totals.balance),
      balanceColor
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...colors.text);
    doc.text("Transactions", 42, 220);

    let currentY = 245;
    drawTableHeader(doc, currentY);
    currentY += 24;

    filteredTransactions.forEach((transaction) => {
      if (currentY > pageHeight - 44) {
        doc.addPage();
        currentY = 62;
        drawTableHeader(doc, currentY);
        currentY += 24;
      }

      const typeLabelRow = transaction.type === TYPE_FILTERS.INCOME ? "Income" : "Expense";
      const amountText = `${transaction.type === TYPE_FILTERS.INCOME ? "+" : "-"}${formatCurrency(transaction.amount)}`;
      const noteBase = transaction.note || (transaction.type === TYPE_FILTERS.INCOME ? "Income" : "Expense");
      const metaText =
        transaction.type === TYPE_FILTERS.INCOME
          ? `${transaction.incomeSource} • ${transaction.incomeReceive}`
          : `${transaction.expenseCategory}${transaction.essential ? " • Essential" : ""}`;

      const noteCell = doc.splitTextToSize(`${noteBase} (${metaText})`, 246)[0] || "-";

      doc.setTextColor(...colors.muted);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(formatDate(transaction.date), 52, currentY);

      doc.setTextColor(...colors.text);
      doc.text(noteCell, 178, currentY);

      doc.setTextColor(...colors.muted);
      doc.text(typeLabelRow, 432, currentY);

      doc.setTextColor(...(transaction.type === TYPE_FILTERS.INCOME ? colors.income : colors.expense));
      doc.setFont("helvetica", "bold");
      doc.text(amountText, 545, currentY, { align: "right" });

      doc.setDrawColor(236, 240, 245);
      doc.line(42, currentY + 8, 553, currentY + 8);
      currentY += 22;
    });

    doc.setTextColor(...colors.muted);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Generated by C-TRACK", 42, pageHeight - 20);

    doc.save(`ctrack-report-${generatedAt.toISOString().slice(0, 10)}.pdf`);
    showToast("PDF exported successfully", "success");
  };

  const handleFilterChange = () => {
    state.typeFilter = elements.reportTypeSelect.value;
    state.rangeFilter = elements.reportRangeSelect.value;
    updateUI();
  };

  const initialize = () => {
    loadFromLocalStorage();
    updateUI();

    elements.reportTypeSelect.addEventListener("change", handleFilterChange);
    elements.reportRangeSelect.addEventListener("change", handleFilterChange);
    elements.exportPdfBtn.addEventListener("click", exportAsPdf);
    elements.exportJsonBtn.addEventListener("click", exportAsJson);
  };

  initialize();
})();
