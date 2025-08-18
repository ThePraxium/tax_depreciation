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
            onChange: (data) => {
                console.log('Assets data changed, updating state and triggering recalculation');
                appState.set('tab3.assets', data);
                this.updateSelectionControls();
                
                // Force immediate recalculation
                setTimeout(() => {
                    if (window.app && window.app.depreciationManager) {
                        window.app.updateTab3Calculations();
                    }
                }, 100);
            }
        });
        
        this.categories = getCategoryCatalog();
        this.categoryLabels = getCategoryLabels();
        this.selectedRows = new Set();
        
        this.setupEventListeners();
        this.populateFormCategories();
    }

    setupEventListeners() {
        // Form-based asset addition
        const addFormBtn = document.getElementById('add-asset-form');
        if (addFormBtn) {
            addFormBtn.addEventListener('click', () => this.addAssetFromForm());
        }

        // Clear form
        const clearFormBtn = document.getElementById('clear-form');
        if (clearFormBtn) {
            clearFormBtn.addEventListener('click', () => this.clearForm());
        }

        // Selection controls
        const selectAllBtn = document.getElementById('select-all');
        if (selectAllBtn) {
            selectAllBtn.addEventListener('click', () => this.selectAll());
        }

        const clearSelectionBtn = document.getElementById('clear-selection');
        if (clearSelectionBtn) {
            clearSelectionBtn.addEventListener('click', () => this.clearSelection());
        }

        const deleteSelectedBtn = document.getElementById('delete-selected');
        if (deleteSelectedBtn) {
            deleteSelectedBtn.addEventListener('click', () => this.deleteSelected());
        }

        const updateScheduleBtn = document.getElementById('update-schedule');
        if (updateScheduleBtn) {
            updateScheduleBtn.addEventListener('click', () => this.updateSchedule());
        }

        // Add example asset button
        const addExampleBtn = document.getElementById('add-example');
        if (addExampleBtn) {
            addExampleBtn.addEventListener('click', () => this.addExampleAsset());
        }

        // Select all checkbox in header
        const selectAllCheckbox = document.getElementById('select-all-checkbox');
        if (selectAllCheckbox) {
            selectAllCheckbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    this.selectAll();
                } else {
                    this.clearSelection();
                }
            });
        }

        // Set default date for new asset form
        const newPisField = document.getElementById('new-pis');
        if (newPisField && !newPisField.value) {
            newPisField.value = formatDateForInput(new Date());
        }
    }

    populateFormCategories() {
        const categorySelect = document.getElementById('new-category');
        if (!categorySelect) return;

        categorySelect.innerHTML = '<option value="">Select category...</option>';
        this.categoryLabels.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.category;
            option.textContent = cat.label;
            categorySelect.appendChild(option);
        });
    }

    addAssetFromForm() {
        const description = document.getElementById('new-description')?.value.trim();
        const category = document.getElementById('new-category')?.value;
        const cost = document.getElementById('new-cost')?.value;
        const placedInService = document.getElementById('new-pis')?.value;
        const customLife = document.getElementById('new-life')?.value;
        const conventionOverride = document.getElementById('new-convention')?.value;

        // Validate required fields
        const errors = [];
        if (!description) errors.push('Description is required');
        if (!category) errors.push('Category is required');
        if (!cost || parseFloat(cost) <= 0) errors.push('Cost must be greater than 0');
        if (!placedInService) errors.push('Placed in Service date is required');

        if (errors.length > 0) {
            NotificationManager.show(errors.join('; '), 'error');
            return;
        }

        const newAsset = {
            description,
            category,
            cost: parseFloat(cost),
            placedInService,
            customLife: customLife ? parseFloat(customLife) : '',
            conventionOverride: conventionOverride || ''
        };

        this.addRow(newAsset);
        this.clearForm();
        
        // Auto-expand results sections to show updated calculations
        expandableManager.expandSection('yearly-results');
        expandableManager.expandSection('asset-detail');
        
        // Force immediate calculation update
        setTimeout(() => {
            if (window.app && window.app.updateTab3Calculations) {
                window.app.updateTab3Calculations();
            }
        }, 100);
        
        NotificationManager.show('Asset added successfully', 'success');
    }

    clearForm() {
        document.getElementById('new-description').value = '';
        document.getElementById('new-category').value = '';
        document.getElementById('new-cost').value = '';
        document.getElementById('new-pis').value = formatDateForInput(new Date());
        document.getElementById('new-life').value = '';
        document.getElementById('new-convention').value = '';
    }

    selectAll() {
        this.selectedRows.clear();
        for (let i = 0; i < this.data.length; i++) {
            this.selectedRows.add(i);
        }
        this.updateCheckboxes();
        this.updateSelectionControls();
    }

    clearSelection() {
        this.selectedRows.clear();
        this.updateCheckboxes();
        this.updateSelectionControls();
    }

    deleteSelected() {
        if (this.selectedRows.size === 0) {
            NotificationManager.show('No assets selected', 'warning');
            return;
        }

        const count = this.selectedRows.size;
        if (!confirm(`Are you sure you want to delete ${count} selected asset(s)?`)) {
            return;
        }

        // Sort indices in descending order to avoid index shifting
        const sortedIndices = Array.from(this.selectedRows).sort((a, b) => b - a);
        
        for (const index of sortedIndices) {
            this.data.splice(index, 1);
        }

        this.selectedRows.clear();
        this.render();
        this.onChange(this.data);
        
        // Force immediate calculation update after deletion
        setTimeout(() => {
            if (window.app && window.app.updateTab3Calculations) {
                window.app.updateTab3Calculations();
            }
        }, 100);
        
        NotificationManager.show(`${count} asset(s) deleted`, 'success');
    }

    updateSchedule() {
        // Trigger manual recalculation
        this.onChange(this.data);
        
        // Auto-expand results sections to show updated calculations
        expandableManager.expandSection('yearly-results');
        
        NotificationManager.show('Schedule updated', 'success');
    }

    addExampleAsset() {
        const exampleAssets = [
            {
                description: 'Kitchen Appliances (Refrigerator & Stove)',
                category: 'Appliances & Equipment',
                cost: 3500,
                placedInService: formatDateForInput(new Date()),
                customLife: '',
                conventionOverride: ''
            },
            {
                description: 'Driveway Resurfacing',
                category: 'Land Improvements',
                cost: 8500,
                placedInService: formatDateForInput(new Date()),
                customLife: '',
                conventionOverride: ''
            },
            {
                description: 'Living Room Furniture Set',
                category: 'Furniture & Fixtures',
                cost: 2800,
                placedInService: formatDateForInput(new Date()),
                customLife: '',
                conventionOverride: ''
            }
        ];

        // Add random example asset
        const randomAsset = exampleAssets[Math.floor(Math.random() * exampleAssets.length)];
        
        this.addRow(randomAsset);
        
        // Auto-expand results sections to show updated calculations
        expandableManager.expandSection('yearly-results');
        expandableManager.expandSection('asset-detail');
        
        // Force immediate calculation update
        setTimeout(() => {
            if (window.app && window.app.updateTab3Calculations) {
                window.app.updateTab3Calculations();
            }
        }, 100);
        
        NotificationManager.show(`Added example: ${randomAsset.description}`, 'success');
    }

    updateSelectionControls() {
        const count = this.selectedRows.size;
        const countElement = document.getElementById('selected-count');
        const deleteBtn = document.getElementById('delete-selected');
        const selectAllCheckbox = document.getElementById('select-all-checkbox');

        if (count > 0) {
            countElement.textContent = `${count} selected`;
            countElement.style.display = 'inline-block';
            deleteBtn.disabled = false;
        } else {
            countElement.style.display = 'none';
            deleteBtn.disabled = true;
        }

        // Update select all checkbox
        if (selectAllCheckbox) {
            selectAllCheckbox.indeterminate = count > 0 && count < this.data.length;
            selectAllCheckbox.checked = count === this.data.length && count > 0;
        }
    }

    updateCheckboxes() {
        const checkboxes = this.tbody.querySelectorAll('.row-checkbox:not(#select-all-checkbox)');
        checkboxes.forEach((checkbox, index) => {
            checkbox.checked = this.selectedRows.has(index);
        });
    }

    toggleRowSelection(index) {
        if (this.selectedRows.has(index)) {
            this.selectedRows.delete(index);
        } else {
            this.selectedRows.add(index);
        }
        this.updateSelectionControls();
    }

    createRow(rowData, index) {
        const tr = document.createElement('tr');
        
        // Selection checkbox
        const selectCell = document.createElement('td');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'row-checkbox';
        checkbox.checked = this.selectedRows.has(index);
        checkbox.addEventListener('change', () => {
            this.toggleRowSelection(index);
        });
        selectCell.appendChild(checkbox);
        tr.appendChild(selectCell);

        // Description (display only - editable via form)
        const descCell = document.createElement('td');
        descCell.textContent = rowData.description || '';
        descCell.title = rowData.description || '';
        tr.appendChild(descCell);

        // Category (display only)
        const catCell = document.createElement('td');
        const categoryInfo = this.categoryLabels.find(cat => cat.category === rowData.category);
        catCell.textContent = categoryInfo ? categoryInfo.category : (rowData.category || '');
        catCell.title = categoryInfo ? categoryInfo.label : (rowData.category || '');
        tr.appendChild(catCell);

        // Cost (display only)
        const costCell = document.createElement('td');
        const cost = parseFloat(rowData.cost);
        costCell.textContent = !isNaN(cost) ? formatCurrency(cost) : '';
        tr.appendChild(costCell);

        // Placed in Service (display only)
        const pisCell = document.createElement('td');
        if (rowData.placedInService) {
            const date = new Date(rowData.placedInService);
            pisCell.textContent = date.toLocaleDateString();
        }
        tr.appendChild(pisCell);

        // Custom Life (display only)
        const lifeCell = document.createElement('td');
        const life = parseFloat(rowData.customLife);
        lifeCell.textContent = !isNaN(life) ? life.toString() : '';
        tr.appendChild(lifeCell);

        // Convention Override (display only)
        const convCell = document.createElement('td');
        convCell.textContent = rowData.conventionOverride || 'Default';
        tr.appendChild(convCell);

        return tr;
    }

    setData(data) {
        super.setData(data);
        this.selectedRows.clear();
        this.updateSelectionControls();
    }

    render() {
        super.render();
        this.updateSelectionControls();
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
        // Show loading state
        this.showLoadingState();
        
        const results = calculateTotalDepreciation(assets, useMidQuarter);
        
        console.log('Updating results with assets:', assets.length, 'Total schedules:', results.yearlyTotals.length);
        
        // Update yearly totals table
        this.updateYearlyTable(results.yearlyTotals);
        
        // Update asset detail table
        this.updateDetailTable(results.assetDetails);
        
        // Update chart
        this.updateChart(results.yearlyTotals);
        
        // Show validation warnings
        this.updateValidationWarnings(assets);
        
        // Update summary metrics
        this.updateSummaryMetrics(assets, results);
        
        // Hide loading state
        this.hideLoadingState();
        
        return results;
    }

    showLoadingState() {
        const chartContainer = document.querySelector('.chart-container');
        if (chartContainer) {
            chartContainer.style.opacity = '0.5';
        }
        
        const yearlyTable = document.querySelector('#yearly-table tbody');
        const detailTable = document.querySelector('#detail-table tbody');
        
        if (yearlyTable) {
            yearlyTable.innerHTML = '<tr><td colspan="2" style="text-align: center; padding: 20px;">🔄 Calculating...</td></tr>';
        }
        
        if (detailTable) {
            detailTable.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 20px;">🔄 Calculating...</td></tr>';
        }
    }

    hideLoadingState() {
        const chartContainer = document.querySelector('.chart-container');
        if (chartContainer) {
            chartContainer.style.opacity = '1';
        }
    }

    updateSummaryMetrics(assets, results) {
        const summaryContainer = document.getElementById('results-summary');
        const validAssets = assets.filter(asset => this.isValidAsset(asset));
        
        if (validAssets.length === 0) {
            if (summaryContainer) {
                summaryContainer.style.display = 'none';
            }
            return;
        }

        // Show summary container
        if (summaryContainer) {
            summaryContainer.style.display = 'block';
        }

        // Calculate metrics
        const totalCost = validAssets.reduce((sum, asset) => sum + (parseFloat(asset.cost) || 0), 0);
        const firstYearDeduction = results.yearlyTotals.length > 0 ? results.yearlyTotals[0].deduction : 0;
        const totalDeductions = results.yearlyTotals.reduce((sum, year) => sum + year.deduction, 0);
        const avgAnnual = results.yearlyTotals.length > 0 ? totalDeductions / results.yearlyTotals.length : 0;

        // Update metric displays
        this.updateElement('summary-asset-count', validAssets.length.toString());
        this.updateElement('summary-total-cost', formatCurrency(totalCost));
        this.updateElement('summary-first-year', formatCurrency(firstYearDeduction));
        this.updateElement('summary-annual-avg', formatCurrency(avgAnnual));
    }

    isValidAsset(asset) {
        return asset.description && 
               asset.category && 
               asset.cost && 
               parseFloat(asset.cost) > 0 && 
               asset.placedInService;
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
        
        // Set up real-time updates for asset changes
        this.setupRealTimeUpdates();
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
        
        console.log('Updating Tab 3 calculations with', assets.length, 'assets');
        this.depreciationManager.updateResults(assets, useMidQuarter);
    }

    setupRealTimeUpdates() {
        // Make app instance available globally for the assets table
        window.app = this;
        
        // Set up observer for asset table changes to trigger immediate updates
        const assetsObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'childList' && mutation.target.id === 'assets-table') {
                    console.log('Asset table DOM changed, triggering update');
                    setTimeout(() => this.updateTab3Calculations(), 50);
                }
            });
        });

        const assetsTable = document.getElementById('assets-table');
        if (assetsTable) {
            assetsObserver.observe(assetsTable, {
                childList: true,
                subtree: true
            });
        }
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