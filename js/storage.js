// LocalStorage management for application state

const STORAGE_KEYS = {
    APP_STATE: 'tax_depreciation_state',
    THEME: 'tax_depreciation_theme'
};

/**
 * Storage manager class
 */
class StorageManager {
    constructor() {
        this.isAvailable = this.checkStorageAvailability();
    }

    /**
     * Check if localStorage is available
     */
    checkStorageAvailability() {
        try {
            const test = 'storage_test';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (e) {
            console.warn('localStorage not available:', e);
            return false;
        }
    }

    /**
     * Save application state
     */
    saveState(state) {
        if (!this.isAvailable) return false;
        
        try {
            const serializedState = JSON.stringify(state);
            localStorage.setItem(STORAGE_KEYS.APP_STATE, serializedState);
            return true;
        } catch (e) {
            console.error('Failed to save state:', e);
            return false;
        }
    }

    /**
     * Load application state
     */
    loadState() {
        if (!this.isAvailable) return this.getDefaultState();

        try {
            const serializedState = localStorage.getItem(STORAGE_KEYS.APP_STATE);
            if (!serializedState) return this.getDefaultState();
            
            const state = JSON.parse(serializedState);
            
            // Validate and merge with defaults
            return this.validateAndMergeState(state);
        } catch (e) {
            console.error('Failed to load state:', e);
            return this.getDefaultState();
        }
    }

    /**
     * Get default application state
     */
    getDefaultState() {
        const today = new Date();
        return {
            tab1: {
                purchasePrice: 400000.0,
                landAmount: 100000.0,
                landPercent: "",
                closingCosts: 6000.0,
                initImprovements: 0.0,
                pisDate: formatDateForInput(today)
            },
            tab3: {
                assets: [
                    {
                        description: "Main Building",
                        category: "Structural (Building/Structure)",
                        cost: 306000.0,
                        placedInService: formatDateForInput(today),
                        customLife: "",
                        conventionOverride: ""
                    },
                    {
                        description: "Driveway Repave",
                        category: "Land Improvements",
                        cost: 8000.0,
                        placedInService: formatDateForInput(new Date(today.getFullYear(), 8, 15)), // Sept 15
                        customLife: "",
                        conventionOverride: ""
                    },
                    {
                        description: "Fridge",
                        category: "Appliances & Equipment",
                        cost: 1200.0,
                        placedInService: formatDateForInput(new Date(today.getFullYear(), 6, 10)), // July 10
                        customLife: "",
                        conventionOverride: ""
                    }
                ]
            },
            preferences: {
                useMidQuarter: false
            }
        };
    }

    /**
     * Validate and merge loaded state with defaults
     */
    validateAndMergeState(loadedState) {
        const defaultState = this.getDefaultState();
        
        // Deep merge function
        const mergeDeep = (target, source) => {
            const result = { ...target };
            
            for (const key in source) {
                if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                    result[key] = mergeDeep(target[key] || {}, source[key]);
                } else if (source[key] !== undefined) {
                    result[key] = source[key];
                }
            }
            
            return result;
        };

        return mergeDeep(defaultState, loadedState);
    }

    /**
     * Save theme preference
     */
    saveTheme(theme) {
        if (!this.isAvailable) return false;
        
        try {
            localStorage.setItem(STORAGE_KEYS.THEME, theme);
            return true;
        } catch (e) {
            console.error('Failed to save theme:', e);
            return false;
        }
    }

    /**
     * Load theme preference
     */
    loadTheme() {
        if (!this.isAvailable) return this.getSystemTheme();

        try {
            const theme = localStorage.getItem(STORAGE_KEYS.THEME);
            return theme || this.getSystemTheme();
        } catch (e) {
            console.error('Failed to load theme:', e);
            return this.getSystemTheme();
        }
    }

    /**
     * Get system theme preference
     */
    getSystemTheme() {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
        return 'light';
    }

    /**
     * Clear all stored data
     */
    clearAll() {
        if (!this.isAvailable) return false;

        try {
            localStorage.removeItem(STORAGE_KEYS.APP_STATE);
            localStorage.removeItem(STORAGE_KEYS.THEME);
            return true;
        } catch (e) {
            console.error('Failed to clear storage:', e);
            return false;
        }
    }

    /**
     * Export state as JSON
     */
    exportState() {
        const state = this.loadState();
        return JSON.stringify(state, null, 2);
    }

    /**
     * Import state from JSON
     */
    importState(jsonString) {
        try {
            const state = JSON.parse(jsonString);
            const validatedState = this.validateAndMergeState(state);
            return this.saveState(validatedState);
        } catch (e) {
            console.error('Failed to import state:', e);
            return false;
        }
    }
}

// Create global storage manager instance
const storage = new StorageManager();

/**
 * Auto-save debouncer to prevent excessive writes
 */
class AutoSaver {
    constructor(storage, delay = 1000) {
        this.storage = storage;
        this.delay = delay;
        this.timeoutId = null;
        this.lastState = null;
    }

    /**
     * Schedule an auto-save
     */
    save(state) {
        // Clear existing timeout
        if (this.timeoutId) {
            clearTimeout(this.timeoutId);
        }

        // Check if state actually changed
        const stateString = JSON.stringify(state);
        if (stateString === this.lastState) {
            return;
        }

        // Schedule save
        this.timeoutId = setTimeout(() => {
            this.storage.saveState(state);
            this.lastState = stateString;
            this.timeoutId = null;
        }, this.delay);
    }

    /**
     * Force immediate save
     */
    saveNow(state) {
        if (this.timeoutId) {
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }
        
        this.storage.saveState(state);
        this.lastState = JSON.stringify(state);
    }
}

// Create global auto-saver instance
const autoSaver = new AutoSaver(storage);