// UI management and interactions

/**
 * Theme manager
 */
class ThemeManager {
    constructor() {
        this.init();
    }

    init() {
        // Load saved theme or detect system preference
        const savedTheme = storage.loadTheme();
        this.setTheme(savedTheme);

        // Set up theme toggle button
        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }

        // Listen for system theme changes
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
                if (!storage.loadTheme()) { // Only auto-switch if no manual preference
                    this.setTheme(e.matches ? 'dark' : 'light');
                }
            });
        }
    }

    setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        const themeIcon = document.querySelector('.theme-icon');
        if (themeIcon) {
            themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
        }
        storage.saveTheme(theme);
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        this.setTheme(newTheme);
    }

    getCurrentTheme() {
        return document.documentElement.getAttribute('data-theme');
    }
}

/**
 * Tab manager
 */
class TabManager {
    constructor() {
        this.init();
    }

    init() {
        const tabButtons = document.querySelectorAll('.tab-button');
        tabButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const tabId = e.target.dataset.tab;
                this.switchTab(tabId);
            });
        });
    }

    switchTab(tabId) {
        // Remove active class from all tabs and content
        document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

        // Add active class to selected tab and content
        const selectedButton = document.querySelector(`[data-tab="${tabId}"]`);
        const selectedContent = document.getElementById(tabId);

        if (selectedButton && selectedContent) {
            selectedButton.classList.add('active');
            selectedContent.classList.add('active');
        }
    }
}

/**
 * Expandable sections manager
 */
class ExpandableManager {
    constructor() {
        this.init();
    }

    init() {
        const toggles = document.querySelectorAll('.expand-toggle');
        toggles.forEach(toggle => {
            toggle.addEventListener('click', (e) => {
                const target = e.currentTarget.dataset.target;
                this.toggleSection(target, e.currentTarget);
            });
        });
    }

    toggleSection(targetId, toggleButton) {
        const content = document.getElementById(targetId);
        if (!content) return;

        const isExpanded = content.classList.contains('expanded');
        
        if (isExpanded) {
            content.classList.remove('expanded');
            toggleButton.classList.remove('expanded');
        } else {
            content.classList.add('expanded');
            toggleButton.classList.add('expanded');
        }
    }

    expandSection(targetId) {
        const content = document.getElementById(targetId);
        const toggle = document.querySelector(`[data-target="${targetId}"]`);
        
        if (content && toggle) {
            content.classList.add('expanded');
            toggle.classList.add('expanded');
        }
    }

    collapseSection(targetId) {
        const content = document.getElementById(targetId);
        const toggle = document.querySelector(`[data-target="${targetId}"]`);
        
        if (content && toggle) {
            content.classList.remove('expanded');
            toggle.classList.remove('expanded');
        }
    }
}

/**
 * Form validator
 */
class FormValidator {
    static validateNumber(value, min = null, max = null) {
        const num = parseFloat(value);
        if (isNaN(num)) return false;
        if (min !== null && num < min) return false;
        if (max !== null && num > max) return false;
        return true;
    }

    static validateDate(value) {
        if (!value) return false;
        const date = new Date(value);
        return !isNaN(date.getTime());
    }

    static validateRequired(value) {
        return value !== null && value !== undefined && value.toString().trim() !== '';
    }
}

/**
 * Notification manager
 */
class NotificationManager {
    static show(message, type = 'info', duration = 5000) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <span class="notification-message">${message}</span>
            <button class="notification-close">&times;</button>
        `;

        // Add styles if not already present
        this.ensureStyles();

        // Add to DOM
        document.body.appendChild(notification);

        // Set up close button
        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => this.remove(notification));

        // Auto-remove after duration
        if (duration > 0) {
            setTimeout(() => this.remove(notification), duration);
        }

        // Animate in
        setTimeout(() => notification.classList.add('show'), 10);

        return notification;
    }

    static remove(notification) {
        if (notification && notification.parentNode) {
            notification.classList.remove('show');
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }
    }

    static ensureStyles() {
        if (document.getElementById('notification-styles')) return;

        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: var(--bg-secondary);
                border: 1px solid var(--border-color);
                border-radius: 4px;
                padding: 12px 16px;
                box-shadow: var(--shadow);
                display: flex;
                align-items: center;
                gap: 12px;
                z-index: 1000;
                transform: translateX(100%);
                transition: transform 0.3s ease;
                max-width: 400px;
            }
            .notification.show {
                transform: translateX(0);
            }
            .notification-info {
                border-left: 4px solid var(--info);
            }
            .notification-success {
                border-left: 4px solid var(--success);
            }
            .notification-warning {
                border-left: 4px solid var(--warning);
            }
            .notification-error {
                border-left: 4px solid var(--danger);
            }
            .notification-message {
                flex: 1;
                color: var(--text-primary);
            }
            .notification-close {
                background: none;
                border: none;
                color: var(--text-secondary);
                cursor: pointer;
                font-size: 18px;
                padding: 0;
                width: 20px;
                height: 20px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .notification-close:hover {
                color: var(--text-primary);
            }
        `;
        document.head.appendChild(style);
    }
}

/**
 * Table manager for dynamic tables
 */
class TableManager {
    constructor(tableId, options = {}) {
        this.table = document.getElementById(tableId);
        this.tbody = this.table ? this.table.querySelector('tbody') : null;
        this.options = {
            allowAdd: true,
            allowDelete: true,
            allowEdit: true,
            ...options
        };
        this.data = [];
        this.onChange = options.onChange || (() => {});
    }

    setData(data) {
        this.data = [...data];
        this.render();
    }

    getData() {
        return [...this.data];
    }

    addRow(rowData) {
        this.data.push(rowData);
        this.render();
        this.onChange(this.data);
    }

    updateRow(index, rowData) {
        if (index >= 0 && index < this.data.length) {
            this.data[index] = { ...this.data[index], ...rowData };
            this.render();
            this.onChange(this.data);
        }
    }

    deleteRow(index) {
        if (index >= 0 && index < this.data.length) {
            this.data.splice(index, 1);
            this.render();
            this.onChange(this.data);
        }
    }

    render() {
        if (!this.tbody) return;

        this.tbody.innerHTML = '';
        
        this.data.forEach((row, index) => {
            const tr = this.createRow(row, index);
            this.tbody.appendChild(tr);
        });
    }

    createRow(rowData, index) {
        const tr = document.createElement('tr');
        // This method should be overridden by specific table implementations
        return tr;
    }

    createActionButtons(index) {
        const actionsCell = document.createElement('td');
        actionsCell.className = 'actions-cell';
        
        if (this.options.allowDelete) {
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'btn btn-danger btn-small';
            deleteBtn.textContent = 'Delete';
            deleteBtn.addEventListener('click', () => this.deleteRow(index));
            actionsCell.appendChild(deleteBtn);
        }
        
        return actionsCell;
    }
}

// Initialize UI managers
const themeManager = new ThemeManager();
const tabManager = new TabManager();
const expandableManager = new ExpandableManager();