document.addEventListener('DOMContentLoaded', () => {

  const STORAGE_KEY = 'expenses';
  const THEME_KEY = 'darkMode';
  const CURRENCY_KEY = 'selectedCurrency';

  const form = document.getElementById('expense-form');
  const list = document.getElementById('expense-list');
  const total = document.getElementById('total-amount');
  const summaryList = document.getElementById('summary-list');

  const filterMonth = document.getElementById('filter-month');
  const filterCategory = document.getElementById('filter-category');
  const themeToggle = document.getElementById('theme-toggle');
  const currencySelect = document.getElementById('currency-select');

  let expenses = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  let currentCurrency = localStorage.getItem(CURRENCY_KEY) || 'EUR';
  let expenseChart = null;

  // Cargar tema guardado
  const isDarkMode = localStorage.getItem(THEME_KEY) === 'true';
  if (isDarkMode) {
    document.body.classList.add('dark-mode');
    themeToggle.textContent = '☀️ Modo Claro';
  }

  // Cargar moneda guardada
  currencySelect.value = currentCurrency;

  themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem(THEME_KEY, isDark);
    themeToggle.textContent = isDark ? '☀️ Modo Claro' : '🌙 Modo Oscuro';
    // Actualizar gráfica para reflejar el cambio de tema
    renderChart();
  });

  // Cambio de moneda
  currencySelect.addEventListener('change', (e) => {
    currentCurrency = e.target.value;
    localStorage.setItem(CURRENCY_KEY, currentCurrency);
    updateUI();
  });

  // Función para formatear moneda
  function formatCurrency(amount) {
    return new Intl.NumberFormat('es-ES', { 
      style: 'currency', 
      currency: currentCurrency 
    }).format(amount);
  }

  function saveExpenses() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  }

  // Render de gastos
  function renderExpenses() {
    list.innerHTML = '';

    const filtered = expenses
      .map(expense => expense)
      .filter(expense => {
        let monthMatch = true;
        let categoryMatch = true;

        if (filterMonth.value && expense.date) {
          monthMatch = expense.date.split('-')[1] === filterMonth.value;
        }
        if (filterCategory.value) {
          categoryMatch = expense.category === filterCategory.value;
        }
        return monthMatch && categoryMatch;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date)); // más reciente arriba

    if (filtered.length === 0) {
      list.innerHTML = '<li>No hay gastos para este filtro</li>';
      return;
    }

    filtered.forEach(expense => {
      const li = document.createElement('li');
      const formattedDate = new Date(expense.date).toLocaleDateString('es-ES');
      const formattedAmount = formatCurrency(expense.amount);

      li.innerHTML = `
        <div>
          <strong>${expense.description}</strong><br>
          <small>${formattedDate} · ${expense.category}</small>
        </div>
        <div>
          ${formattedAmount}
          <button data-id="${expense.id}">X</button>
        </div>
      `;
      list.appendChild(li);
    });
  }

  // Render de resumen por categoría con barra
  function renderSummary() {
    summaryList.innerHTML = '';

    const summary = {};
    const totalAmount = expenses.reduce((acc, e) => acc + Number(e.amount), 0);

    expenses.forEach(exp => {
      summary[exp.category] = (summary[exp.category] || 0) + Number(exp.amount);
    });

    for (const category in summary) {
      const li = document.createElement('li');
      const percent = totalAmount ? ((summary[category] / totalAmount) * 100).toFixed(1) : 0;
      li.innerHTML = `
        <strong>${category}:</strong> ${formatCurrency(summary[category])}
        <div style="background: #eee; border-radius: 4px; height: 8px; margin-top: 4px; overflow: hidden;">
          <div style="background: #2c3e50; width: ${percent}%; height: 100%;"></div>
        </div>
      `;
      summaryList.appendChild(li);
    }
  }

  function renderTotal() {
    const sum = expenses.reduce((acc, e) => acc + Number(e.amount), 0);
    total.textContent = formatCurrency(sum);
  }

  // Render de gráfica de pastel
  function renderChart() {
    const ctx = document.getElementById('expense-chart');
    if (!ctx) return;

    const summary = {};
    expenses.forEach(exp => {
      summary[exp.category] = (summary[exp.category] || 0) + Number(exp.amount);
    });

    const categories = Object.keys(summary);
    const amounts = Object.values(summary);

    // Colores para las categorías
    const colors = {
      'comida': '#3498db',
      'transporte': '#e74c3c',
      'ocio': '#2ecc71',
      'otros': '#f39c12'
    };

    const backgroundColors = categories.map(cat => colors[cat] || '#95a5a6');

    if (expenseChart) {
      expenseChart.destroy();
    }

    const isDark = document.body.classList.contains('dark-mode');
    const textColor = isDark ? '#e0e0e0' : '#333333';

    expenseChart = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: categories,
        datasets: [{
          data: amounts,
          backgroundColor: backgroundColors,
          borderColor: isDark ? '#2d2d2d' : '#ffffff',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: textColor,
              padding: 15,
              font: {
                size: 14
              }
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                const label = context.label || '';
                const value = formatCurrency(context.parsed);
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const percentage = ((context.parsed / total) * 100).toFixed(1);
                return `${label}: ${value} (${percentage}%)`;
              }
            }
          }
        }
      }
    });
  }

  function updateUI() {
    renderExpenses();
    renderTotal();
    renderSummary();
    renderChart();
    saveExpenses();
  }

  // Submit formulario
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const description = document.getElementById('description').value.trim();
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const date = document.getElementById('date').value;

    if (!description) return alert('La descripción es obligatoria');
    if (!amount || amount <= 0) return alert('El monto debe ser mayor a 0');
    if (!date) return alert('Debes seleccionar una fecha');
    if (new Date(date) > new Date()) return alert('No puedes agregar gastos del futuro');

    expenses.push({ id: Date.now(), description, amount, category, date });
    form.reset();
    updateUI();
  });

  // Eliminar gasto
  list.addEventListener('click', (e) => {
    if (e.target.tagName === 'BUTTON') {
      const id = Number(e.target.dataset.id);
      expenses = expenses.filter(exp => exp.id !== id);
      updateUI();
    }
  });

  filterMonth.addEventListener('change', updateUI);
  filterCategory.addEventListener('change', updateUI);

  updateUI();
});
