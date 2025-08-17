// Main application logic

/**
 * Application state manager
 */
class AppState {
    constructor() {
        this.state = storage.loadState();
        this.listeners = [];
    }

    get(path) {
        const keys = path.split('.');
        let value = this.state;
        for (const key of keys) {
            value = value?.[key];
        }
        return value;
    }

    set(path, value) {
        const keys = path.split('.');
        const lastKey = keys.pop();
        let obj = this.state;
        
        for (const key of keys) {
            if (!obj[key] || typeof obj[key] !== 'object') {
                obj[key] = {};
            }
            obj = obj[key];
        }
        
        obj[lastKey] = value;
        this.notifyListeners();
        autoSaver.save(this.state);
    }

    getState() {
        return this.state;
    }

    setState(newState) {
        this.state = newState;
        this.notifyListeners();
        autoSaver.saveNow(this.state);
    }

    subscribe(listener) {
        this.listeners.push(listener);
        return () => {
            const index = this.listeners.indexOf(listener);
            if (index > -1) {
                this.listeners.splice(index, 1);
            }
        };
    }

    notifyListeners() {
        this.listeners.forEach(listener => listener(this.state));
    }
}

/**
 * Assets table manager
 */
class AssetsTableManager extends TableManager {
    constructor() {
        super('assets-table', {
            onChange: (data) => appState.set('tab3.assets', data)
        });
        
        this.categories = getCategoryCatalog();
        this.categoryLabels = getCategoryLabels();
        
        // Set up add asset button
        const addBtn = document.getElementById('add-asset');
        if (addBtn) {
            addBtn.addEventListener('click', () => this.addEmptyRow());
        }

        // Set up clear assets button
        const clearBtn = document.getElementById('clear-assets');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.clearAll());
        }
    }

    addEmptyRow() {
        const newAsset = {
            description: '',
            category: '',
            cost: '',
            placedInService: formatDateForInput(new Date()),
            customLife: '',
            conventionOverride: ''
        };
        this.addRow(newAsset);
    }

    clearAll() {
        if (confirm('Are you sure you want to clear all assets?')) {
            this.setData([]);
        }
    }

    createRow(rowData, index) {
        const tr = document.createElement('tr');
        
        // Description
        const descCell = document.createElement('td');
        const descInput = document.createElement('input');
        descInput.type = 'text';
        descInput.value = rowData.description || '';
        descInput.addEventListener('input', (e) => {
            this.updateRow(index, { description: e.target.value });
        });
        descCell.appendChild(descInput);
        tr.appendChild(descCell);

        // Category
        const catCell = document.createElement('td');
        const catSelect = document.createElement('select');
        catSelect.innerHTML = '<option value="">Select category...</option>';
        this.categoryLabels.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.category;
            option.textContent = cat.label;
            option.selected = cat.category === rowData.category;
            catSelect.appendChild(option);
        });
        catSelect.addEventListener('change', (e) => {
            this.updateRow(index, { category: e.target.value });
        });
        catCell.appendChild(catSelect);
        tr.appendChild(catCell);

        // Cost
        const costCell = document.createElement('td');
        const costInput = document.createElement('input');
        costInput.type = 'number';
        costInput.min = '0';
        costInput.step = '0.01';
        costInput.value = rowData.cost || '';
        costInput.addEventListener('input', (e) => {
            this.updateRow(index, { cost: e.target.value });
        });
        costCell.appendChild(costInput);
        tr.appendChild(costCell);

        // Placed in Service
        const pisCell = document.createElement('td');
        const pisInput = document.createElement('input');
        pisInput.type = 'date';
        pisInput.value = rowData.placedInService || '';
        pisInput.addEventListener('input', (e) => {
            this.updateRow(index, { placedInService: e.target.value });
        });
        pisCell.appendChild(pisInput);
        tr.appendChild(pisCell);

        // Custom Life
        const lifeCell = document.createElement('td');
        const lifeInput = document.createElement('input');
        lifeInput.type = 'number';
        lifeInput.min = '0';
        lifeInput.step = '0.1';
        lifeInput.value = rowData.customLife || '';
        lifeInput.placeholder = 'Optional';
        lifeInput.addEventListener('input', (e) => {
            this.updateRow(index, { customLife: e.target.value });
        });
        lifeCell.appendChild(lifeInput);
        tr.appendChild(lifeCell);

        // Convention Override
        const convCell = document.createElement('td');
        const convSelect = document.createElement('select');
        const conventions = ['', 'mid-month', 'half-year', 'mid-quarter'];
        conventions.forEach(conv => {
            const option = document.createElement('option');
            option.value = conv;
            option.textContent = conv || 'Default';
            option.selected = conv === rowData.conventionOverride;
            convSelect.appendChild(option);
        });
        convSelect.addEventListener('change', (e) => {
            this.updateRow(index, { conventionOverride: e.target.value });
        });
        convCell.appendChild(convSelect);
        tr.appendChild(convCell);

        // Actions
        tr.appendChild(this.createActionButtons(index));

        return tr;
    }
}

/**
 * Depreciation calculator and chart manager
 */
class DepreciationManager {
    constructor() {
        this.chart = null;
        this.initChart();
    }

    initChart() {
        const ctx = document.getElementById('depreciation-chart');
        if (!ctx) return;

        this.chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Annual Depreciation',
                    data: [],
                    backgroundColor: 'rgba(13, 110, 253, 0.6)',
                    borderColor: 'rgba(13, 110, 253, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    title: {
                        display: true,
                        text: 'Depreciation by Year',
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()
                    },
                    legend: {
                        labels: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Deduction ($)',
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()
                        },
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim(),
                            callback: function(value) {
                                return '$' + value.toLocaleString();
                            }
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-light').trim()
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'Year',
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()
                        },
                        ticks: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim()
                        },
                        grid: {
                            color: getComputedStyle(document.documentElement).getPropertyValue('--border-light').trim()
                        }
                    }
                }
            }
        });
    }

    updateChart(yearlyData) {
        if (!this.chart) return;

        const labels = yearlyData.map(item => item.year.toString());
        const data = yearlyData.map(item => item.deduction);

        this.chart.data.labels = labels;
        this.chart.data.datasets[0].data = data;
        this.chart.update();
    }

    updateResults(assets, useMidQuarter = false) {
        const results = calculateTotalDepreciation(assets, useMidQuarter);
        
        // Update yearly totals table
        this.updateYearlyTable(results.yearlyTotals);
        
        // Update asset detail table
        this.updateDetailTable(results.assetDetails);
        
        // Update chart
        this.updateChart(results.yearlyTotals);
        
        // Show validation warnings
        this.updateValidationWarnings(assets);
    }

    updateYearlyTable(yearlyData) {
        const tbody = document.querySelector('#yearly-table tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        yearlyData.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.year}</td>
                <td>${formatCurrency(item.deduction)}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    updateDetailTable(detailData) {
        const tbody = document.querySelector('#detail-table tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        detailData.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.year}</td>
                <td>${item.asset}</td>
                <td>${formatCurrency(item.deduction)}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    updateValidationWarnings(assets) {
        const warningsContainer = document.getElementById('validation-warnings');
        if (!warningsContainer) return;

        const incomplete = [];
        assets.forEach((asset, index) => {
            const missing = validateAsset(asset);
            if (missing.length > 0) {
                incomplete.push({
                    row: index + 1,
                    missing: missing
                });
            }
        });

        if (incomplete.length === 0) {
            warningsContainer.style.display = 'none';
            return;
        }

        warningsContainer.style.display = 'block';
        warningsContainer.innerHTML = `
            <h4>⚠️ Incomplete Assets</h4>
            <p>${incomplete.length} row(s) are incomplete and were ignored. Fill the required fields to include them.</p>
            <ul>
                ${incomplete.map(item => 
                    `<li>Row ${item.row}: Missing ${item.missing.join(', ')}</li>`
                ).join('')}
            </ul>
        `;
    }
}

/**
 * Main application class
 */
class TaxDepreciationApp {
    constructor() {
        this.appState = new AppState();
        this.assetsTable = new AssetsTableManager();
        this.depreciationManager = new DepreciationManager();
        
        this.init();
    }

    init() {
        // Load initial state
        this.loadStateToUI();
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Subscribe to state changes
        this.appState.subscribe((state) => {
            this.onStateChange(state);
        });

        // Initial calculations
        this.updateCalculations();
    }

    setupEventListeners() {
        // Tab 1 inputs
        const tab1Inputs = [
            'purchase-price', 'land-value', 'land-percent',
            'closing-costs', 'initial-improvements', 'pis-date'
        ];
        
        tab1Inputs.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('input', () => this.updateTab1State());
            }
        });

        // Mid-quarter toggle
        const midQuarterToggle = document.getElementById('mid-quarter-toggle');
        if (midQuarterToggle) {
            midQuarterToggle.addEventListener('change', (e) => {
                this.appState.set('preferences.useMidQuarter', e.target.checked);
            });
        }
    }

    loadStateToUI() {
        const state = this.appState.getState();
        
        // Load Tab 1 values
        const tab1 = state.tab1;
        if (tab1) {
            this.setInputValue('purchase-price', tab1.purchasePrice);
            this.setInputValue('land-value', tab1.landAmount);
            this.setInputValue('land-percent', tab1.landPercent);
            this.setInputValue('closing-costs', tab1.closingCosts);
            this.setInputValue('initial-improvements', tab1.initImprovements);
            this.setInputValue('pis-date', tab1.pisDate);
        }

        // Load Tab 3 values
        const tab3 = state.tab3;
        if (tab3 && tab3.assets) {
            this.assetsTable.setData(tab3.assets);
        }

        // Load preferences
        const preferences = state.preferences;
        if (preferences) {
            this.setInputValue('mid-quarter-toggle', preferences.useMidQuarter, 'checked');
        }

        // Load category catalog
        this.loadCategoryCatalog();
    }

    setInputValue(id, value, property = 'value') {
        const element = document.getElementById(id);
        if (element && value !== undefined) {
            element[property] = value;
        }
    }

    updateTab1State() {
        const tab1State = {
            purchasePrice: parseFloat(document.getElementById('purchase-price')?.value) || 0,
            landAmount: parseFloat(document.getElementById('land-value')?.value) || 0,
            landPercent: document.getElementById('land-percent')?.value || '',
            closingCosts: parseFloat(document.getElementById('closing-costs')?.value) || 0,
            initImprovements: parseFloat(document.getElementById('initial-improvements')?.value) || 0,
            pisDate: document.getElementById('pis-date')?.value || ''
        };
        
        // Validate inputs
        this.validateTab1Inputs(tab1State);
        
        this.appState.set('tab1', tab1State);
    }

    validateTab1Inputs(state) {
        const errors = [];
        
        if (state.purchasePrice < 0) {
            errors.push('Purchase price cannot be negative');
        }
        
        if (state.landAmount < 0) {
            errors.push('Land value cannot be negative');
        }
        
        if (state.landPercent && (isNaN(state.landPercent) || state.landPercent < 0 || state.landPercent > 100)) {
            errors.push('Land percent must be between 0 and 100');
        }
        
        if (state.closingCosts < 0) {
            errors.push('Closing costs cannot be negative');
        }
        
        if (state.initImprovements < 0) {
            errors.push('Initial improvements cannot be negative');
        }
        
        if (state.pisDate && !FormValidator.validateDate(state.pisDate)) {
            errors.push('Invalid placed-in-service date');
        }
        
        if (errors.length > 0) {
            NotificationManager.show(errors.join('; '), 'warning');
        }
    }

    onStateChange(state) {
        this.updateCalculations();
        this.updateMainBuildingSync();
    }

    updateCalculations() {
        // Update Tab 1 calculations
        this.updateTab1Calculations();
        
        // Update Tab 3 calculations
        this.updateTab3Calculations();
    }

    updateTab1Calculations() {
        const tab1 = this.appState.get('tab1');
        if (!tab1) return;

        const basis = calculateDepreciableBasis(
            tab1.purchasePrice,
            tab1.landAmount,
            tab1.landPercent,
            tab1.closingCosts,
            tab1.initImprovements
        );

        // Update results display
        this.updateElement('result-land-value', formatCurrency(basis.landValue));
        this.updateElement('result-building-portion', formatCurrency(basis.buildingPortion));
        this.updateElement('result-closing-costs', formatCurrency(basis.allocableClosingCosts));
        this.updateElement('result-improvements', formatCurrency(basis.initialCapImprovements));
        this.updateElement('result-depreciable-basis', formatCurrency(basis.depreciableBasis));

        // Update metrics
        const annualAmount = basis.depreciableBasis / 27.5;
        this.updateElement('metric-annual', formatCurrency(annualAmount));

        if (tab1.pisDate) {
            const pisDate = new Date(tab1.pisDate);
            const firstFrac = midMonthFirstFraction(pisDate);
            const firstYear = annualAmount * firstFrac;
            this.updateElement('metric-first-year', formatCurrency(firstYear));
            
            const monthName = pisDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            this.updateElement('metric-caption', 
                `Mid-month first-year fraction for ${monthName}: ${firstFrac.toFixed(4)}`);
        }
    }

    updateTab3Calculations() {
        const assets = this.appState.get('tab3.assets') || [];
        const useMidQuarter = this.appState.get('preferences.useMidQuarter') || false;
        
        this.depreciationManager.updateResults(assets, useMidQuarter);
    }

    updateMainBuildingSync() {
        // Sync main building with Tab 1 values if needed
        const assets = this.appState.get('tab3.assets') || [];
        const tab1 = this.appState.get('tab1');
        
        if (!tab1) return;

        const basis = calculateDepreciableBasis(
            tab1.purchasePrice,
            tab1.landAmount,
            tab1.landPercent,
            tab1.closingCosts,
            tab1.initImprovements
        );

        // Find main building asset
        const mainBuildingIndex = assets.findIndex(asset => 
            asset.description === 'Main Building'
        );

        if (mainBuildingIndex >= 0) {
            const updatedAssets = [...assets];
            updatedAssets[mainBuildingIndex] = {
                ...updatedAssets[mainBuildingIndex],
                cost: basis.depreciableBasis,
                placedInService: tab1.pisDate
            };
            this.appState.set('tab3.assets', updatedAssets);
            this.assetsTable.setData(updatedAssets);
        }
    }

    updateElement(id, content) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = content;
        }
    }

    loadCategoryCatalog() {
        const catalog = getCategoryCatalog();
        const tbody = document.querySelector('#category-catalog tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        catalog.forEach(cat => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${cat.category}</td>
                <td>${cat.classLife}</td>
                <td>${cat.convention}</td>
                <td>${cat.notes}</td>
                <td>${cat.examples}</td>
            `;
            tbody.appendChild(tr);
        });
    }
}

// Initialize application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    // Create global app instance
    window.app = new TaxDepreciationApp();
});

// Make appState globally available for debugging
let appState;

// Fix for setting today's date in the PIS field on load
document.addEventListener('DOMContentLoaded', () => {
    // Set today's date as default for PIS field if empty
    const pisField = document.getElementById('pis-date');
    if (pisField && !pisField.value) {
        pisField.value = formatDateForInput(new Date());
    }
});