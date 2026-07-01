const form = document.getElementById("cashForm");
const salaryInput = document.getElementById("salaryInput");
const saveSalaryBtn = document.getElementById("saveSalaryBtn");
const expenseName = document.getElementById("expenseName");
const expenseAmount = document.getElementById("expenseAmount");
const errorMsg = document.getElementById("errorMsg");

const totalSalary = document.getElementById("totalSalary");
const totalExpense = document.getElementById("totalExpense");
const balance = document.getElementById("balance");
const balanceBox = document.getElementById("balanceBox");
const alertBox = document.getElementById("alertBox");

const expenseList = document.getElementById("expenseList");
const downloadBtn = document.getElementById("downloadBtn");
const chartCanvas = document.getElementById("expenseChart");

let salary = 0;
let expenses = [];
let chart = null;

const STORAGE_KEYS = {
  salary: "cashflow_salary",
  expenses: "cashflow_expenses"
};

loadData();
render();

saveSalaryBtn.addEventListener("click", function () {
  errorMsg.textContent = "";

  const salaryValue = Number(salaryInput.value);

  if (salaryValue <= 0) {
    showError("Please enter a valid salary.");
    return;
  }

  salary = salaryValue;

  saveData();
  render();
});

form.addEventListener("submit", function (e) {
  e.preventDefault();

  errorMsg.textContent = "";

  const nameValue = expenseName.value.trim();
  const amountValue = Number(expenseAmount.value);

  if (salary <= 0) {
    showError("Please save salary first.");
    return;
  }

  if (nameValue === "") {
    showError("Please enter expense name.");
    return;
  }

  if (amountValue <= 0) {
    showError("Please enter a valid expense amount.");
    return;
  }

  const expense = {
    id: Date.now(),
    name: nameValue,
    amount: amountValue,
    date: new Date().toLocaleString("en-IN")
  };

  expenses.push(expense);

  saveData();
  render();

  expenseName.value = "";
  expenseAmount.value = "";
  expenseName.focus();
});

downloadBtn.addEventListener("click", function () {
  if (salary <= 0 && expenses.length === 0) {
    showError("No data available for report.");
    return;
  }

  errorMsg.textContent = "";

  const jsPDF = window.jspdf.jsPDF;

  const total = getTotalExpense();
  const remaining = salary - total;
  const today = new Date().toLocaleString("en-IN");

  const pageHeight = Math.max(110, 95 + expenses.length * 8);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [80, pageHeight]
  });

  let y = 10;

  doc.setFont("courier", "bold");
  doc.setFontSize(13);
  centerText(doc, "CASH-FLOW", y);

  y += 6;

  doc.setFont("courier", "normal");
  doc.setFontSize(9);
  centerText(doc, "Salary and Expense Tracker", y);

  y += 5;
  centerText(doc, getPdfDate(today), y);

  y += 6;
  doc.text("--------------------------------", 8, y);

  y += 7;

  doc.setFont("courier", "bold");
  doc.text("SUMMARY", 8, y);

  y += 6;

  doc.setFont("courier", "normal");
  doc.text("Salary   : " + pdfMoney(salary), 8, y);

  y += 5;
  doc.text("Expenses : " + pdfMoney(total), 8, y);

  y += 5;
  doc.text("Balance  : " + pdfMoney(remaining), 8, y);

  y += 6;
  doc.text("--------------------------------", 8, y);

  y += 7;

  doc.setFont("courier", "bold");
  doc.text("EXPENSES", 8, y);

  y += 6;

  doc.setFont("courier", "normal");

  if (expenses.length === 0) {
    doc.text("No expenses added.", 8, y);
    y += 6;
  } else {
    expenses.forEach(function (expense, index) {
      const number = index + 1 + ". ";
      const name = shortText(expense.name, 18);
      const amount = pdfMoney(expense.amount);

      doc.text(number + name, 8, y);
      doc.text(amount, 50, y);

      y += 6;
    });
  }

  doc.text("--------------------------------", 8, y);

  y += 7;

  doc.setFont("courier", "bold");
  centerText(doc, "Final Balance", y);

  y += 5;
  centerText(doc, pdfMoney(remaining), y);

  y += 7;

  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  centerText(doc, "Cash-Flow Receipt", y);

  const fileName = "cash-flow-receipt.pdf";
  doc.save(fileName);
});

expenseList.addEventListener("click", function (e) {
  if (!e.target.classList.contains("delete-btn")) {
    return;
  }

  const id = Number(e.target.dataset.id);

  expenses = expenses.filter(function (expense) {
    return expense.id !== id;
  });

  saveData();
  render();
});

function loadData() {
  const savedSalary = localStorage.getItem(STORAGE_KEYS.salary);
  const savedExpenses = localStorage.getItem(STORAGE_KEYS.expenses);

  const parsedSalary = Number(savedSalary);
  salary = Number.isFinite(parsedSalary) && parsedSalary > 0 ? parsedSalary : 0;

  try {
    const parsedExpenses = savedExpenses ? JSON.parse(savedExpenses) : [];

    if (Array.isArray(parsedExpenses)) {
      expenses = parsedExpenses
        .filter(function (expense) {
          return (
            expense &&
            typeof expense.name === "string" &&
            expense.name.trim() !== "" &&
            Number.isFinite(Number(expense.amount)) &&
            Number(expense.amount) > 0
          );
        })
        .map(function (expense, index) {
          return {
            id: Number(expense.id) || Date.now() + index,
            name: expense.name.trim(),
            amount: Number(expense.amount),
            date: expense.date || new Date().toLocaleString("en-IN")
          };
        });
    } else {
      expenses = [];
    }
  } catch (error) {
    expenses = [];
  }

  if (salary > 0) {
    salaryInput.value = salary;
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEYS.salary, String(salary));
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  } catch (error) {
    showError("Unable to save data in browser storage.");
  }
}

function render() {
  const total = getTotalExpense();
  const remaining = salary - total;

  totalSalary.textContent = formatMoney(salary);
  totalExpense.textContent = formatMoney(total);
  balance.textContent = formatMoney(remaining);

  showBalanceAlert(remaining);
  renderExpenses();
  updateChart(remaining, total);
}

function renderExpenses() {
  expenseList.innerHTML = "";

  if (expenses.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No expenses added yet.";
    expenseList.appendChild(empty);
    return;
  }

  expenses.forEach(function (expense) {
    const item = document.createElement("li");

    const info = document.createElement("div");
    info.className = "expense-info";

    const name = document.createElement("span");
    name.className = "expense-name";
    name.textContent = expense.name;

    const date = document.createElement("span");
    date.className = "expense-date";
    date.textContent = expense.date;

    info.appendChild(name);
    info.appendChild(date);

    const amount = document.createElement("span");
    amount.className = "expense-amount";
    amount.textContent = formatMoney(expense.amount);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Remove";
    deleteBtn.title = "Remove expense";
    deleteBtn.setAttribute("aria-label", "Remove expense");
    deleteBtn.dataset.id = expense.id;

    item.appendChild(info);
    item.appendChild(amount);
    item.appendChild(deleteBtn);

    expenseList.appendChild(item);
  });
}

function updateChart(remaining, total) {
  if (chart) {
    chart.destroy();
  }

  if (salary <= 0 && total <= 0) {
    return;
  }

  chart = new Chart(chartCanvas, {
    type: "pie",
    data: {
      labels: ["Remaining Balance", "Total Expenses"],
      datasets: [
        {
          data: [Math.max(remaining, 0), total],
          backgroundColor: ["#2563eb", "#dc2626"]
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false
    }
  });
}

function getTotalExpense() {
  return expenses.reduce(function (total, expense) {
    return total + Number(expense.amount);
  }, 0);
}

function showBalanceAlert(remaining) {
  const limit = salary * 0.1;

  if (salary > 0 && remaining <= limit) {
    balanceBox.classList.add("danger");
    alertBox.classList.add("show");
  } else {
    balanceBox.classList.remove("danger");
    alertBox.classList.remove("show");
  }
}

function showError(message) {
  errorMsg.textContent = message;
}

function formatMoney(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });
}

function pdfMoney(amount) {
  return "Rs. " + Number(amount).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });
}

function shortText(text, limit) {
  if (text.length <= limit) {
    return text;
  }

  return text.slice(0, limit) + "...";
}

function getPdfDate(dateText) {
  if (!dateText) {
    return "-";
  }

  return dateText.split(",")[0];
}

function centerText(doc, text, y) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const textWidth = doc.getTextWidth(text);
  const x = (pageWidth - textWidth) / 2;

  doc.text(text, x, y);
}