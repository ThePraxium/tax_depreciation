// Depreciation calculation functions converted from Python

/**
 * Category catalog with depreciation rules
 */
function getCategoryCatalog() {
    return [
        {
            category: "Structural (Building/Structure)",
            classLife: 27.5,
            convention: "mid-month",
            notes: "Residential rental real property (MACRS SL). Integral, permanent building components.",
            examples: "Roof, siding, windows/exterior doors, foundation, load-bearing walls, plumbing/wiring, building-wide HVAC (furnace, condenser, ductwork)"
        },
        {
            category: "Interior Structural Components",
            classLife: 27.5,
            convention: "mid-month",
            notes: "Permanent interior elements treated as part of the building.",
            examples: "Drywall/plaster, permanently attached hardwood/tile, interior doors/trim, built-in cabinetry/vanities, stairways"
        },
        {
            category: "Land Improvements",
            classLife: 15.0,
            convention: "half-year",
            notes: "Improvements to the site, not part of the building structure.",
            examples: "Driveway/parking pad, fences, retaining walls, patios/walkways, freestanding/yard decks, exterior lighting, irrigation"
        },
        {
            category: "Site Utilities (Exterior)",
            classLife: 15.0,
            convention: "half-year",
            notes: "Utility infrastructure on the property grounds (outside the building envelope).",
            examples: "Site electrical to outbuildings, exterior water/sewer lines on lot, storm drainage, irrigation controllers"
        },
        {
            category: "Appliances & Equipment",
            classLife: 5.0,
            convention: "half-year",
            notes: "Movable personal property; not integral to the building.",
            examples: "Refrigerator, range/oven, microwave, dishwasher (portable or easily removable), washer/dryer, window/portable A/C, dehumidifier"
        },
        {
            category: "Furniture & Fixtures",
            classLife: 5.0,
            convention: "half-year",
            notes: "Furnishings and non-structural fixtures removable without damage.",
            examples: "Beds, sofas, tables/chairs, lamps, blinds/shades, freestanding shelves, area rugs"
        },
        {
            category: "Low-Voltage / Security / Telecom",
            classLife: 5.0,
            convention: "half-year",
            notes: "Specialty electronics not integral to building structure.",
            examples: "Security/alarm panels & sensors, cameras/NVR, doorbell cams, structured cabling, Wi‑Fi access points, intercoms"
        },
        {
            category: "Dedicated/Unit-Specific Mechanical",
            classLife: 5.0,
            convention: "half-year",
            notes: "Mechanical/electrical serving a distinct space and not building-wide; facts matter.",
            examples: "Mini-split for one room, through‑wall A/C (non‑central), dedicated exhaust or make‑up air for a room"
        },
        {
            category: "Power Generation / Specialty Equipment",
            classLife: 5.0,
            convention: "half-year",
            notes: "Certain equipment may fall in 5–7 year classes; verify facts and predominant use.",
            examples: "Standby generator, water pumps for wells, dedicated compressors"
        },
        {
            category: "Solar Energy Property",
            classLife: 5.0,
            convention: "half-year",
            notes: "Renewable energy property (MACRS 5-yr). Separate credits may apply; consult advisor.",
            examples: "PV panels, inverters, racking (serving the rental)"
        },
        {
            category: "Floor Coverings – Personal Property",
            classLife: 5.0,
            convention: "half-year",
            notes: "Removable coverings typically treated as personal property.",
            examples: "Carpet, floating/LVP click‑lock (not glued as structural)"
        },
        {
            category: "Flooring – Structural",
            classLife: 27.5,
            convention: "mid-month",
            notes: "Permanent flooring treated as part of the building.",
            examples: "Nailed/glued hardwood, tile set in mortar, glued sheet vinyl integral to subfloor"
        }
    ];
}

/**
 * Create category labels with examples for dropdowns
 */
function getCategoryLabels() {
    const catalog = getCategoryCatalog();
    return catalog.map(cat => {
        const examplePreview = cat.examples.split(',').slice(0, 3).join(',');
        return {
            label: `${cat.category} — e.g., ${examplePreview}`,
            category: cat.category
        };
    });
}

/**
 * Calculate depreciable basis for building
 */
function calculateDepreciableBasis(purchasePrice, landValueAmount = null, landPercent = null, 
                                 allocableClosingCosts = 0, initialCapImprovements = 0) {
    purchasePrice = parseFloat(purchasePrice) || 0;
    allocableClosingCosts = parseFloat(allocableClosingCosts) || 0;
    initialCapImprovements = parseFloat(initialCapImprovements) || 0;

    let landValue;
    if (landPercent !== null && landPercent !== "" && !isNaN(landPercent)) {
        landValue = purchasePrice * (parseFloat(landPercent) / 100);
    } else {
        landValue = parseFloat(landValueAmount) || 0;
    }

    const buildingPortion = Math.max(0, purchasePrice - landValue);
    const basis = buildingPortion + allocableClosingCosts + initialCapImprovements;

    return {
        landValue: landValue,
        buildingPortion: buildingPortion,
        allocableClosingCosts: allocableClosingCosts,
        initialCapImprovements: initialCapImprovements,
        depreciableBasis: basis
    };
}

/**
 * Determine quarter from date
 */
function determineQuarter(date) {
    return Math.floor((date.getMonth()) / 3) + 1;
}

/**
 * Calculate mid-month first year fraction
 */
function midMonthFirstFraction(placedInServiceDate) {
    const month = placedInServiceDate.getMonth() + 1; // getMonth() is 0-based
    return ((12 - month) + 0.5) / 12.0;
}

/**
 * Calculate mid-quarter first year fraction
 */
function midQuarterFirstFraction(quarter) {
    const fractions = {
        1: 10.5/12,
        2: 7.5/12,
        3: 4.5/12,
        4: 1.5/12
    };
    return fractions[quarter];
}

/**
 * Build straight-line depreciation schedule
 */
function buildSLSchedule(cost, lifeYears, placedInService, convention = "half-year", useMidQuarter = false) {
    cost = parseFloat(cost);
    if (cost <= 0) {
        return [];
    }

    lifeYears = parseFloat(lifeYears);
    const pis = new Date(placedInService);
    const startYear = pis.getFullYear();
    const fullYear = cost / lifeYears;

    // Calculate first-year fraction
    let firstFrac;
    if (convention === "mid-month") {
        firstFrac = midMonthFirstFraction(pis);
    } else {
        if (useMidQuarter) {
            const quarter = determineQuarter(pis);
            firstFrac = midQuarterFirstFraction(quarter);
        } else {
            firstFrac = 0.5;
        }
    }

    // Calculate schedule structure
    const remaining = lifeYears - firstFrac;
    const nFull = Math.floor(remaining - 1e-9); // Avoid floating point edge cases
    let lastFrac = remaining - nFull;
    lastFrac = Math.max(0.0, lastFrac);

    const schedule = [];
    
    // First year
    schedule.push({
        year: startYear,
        deduction: Math.round(fullYear * firstFrac * 100) / 100
    });

    // Middle full years
    for (let i = 1; i <= nFull; i++) {
        schedule.push({
            year: startYear + i,
            deduction: Math.round(fullYear * 100) / 100
        });
    }

    // Final year (if needed)
    if (lastFrac > 0) {
        schedule.push({
            year: startYear + nFull + 1,
            deduction: Math.round(fullYear * lastFrac * 100) / 100
        });
    }

    // Group by year and sum (in case of overlaps)
    const yearTotals = {};
    schedule.forEach(item => {
        if (yearTotals[item.year]) {
            yearTotals[item.year] += item.deduction;
        } else {
            yearTotals[item.year] = item.deduction;
        }
    });

    // Convert back to array and round
    return Object.entries(yearTotals).map(([year, deduction]) => ({
        year: parseInt(year),
        deduction: Math.round(deduction * 100) / 100
    })).sort((a, b) => a.year - b.year);
}

/**
 * Validate required asset fields
 */
function validateAsset(asset) {
    const missing = [];

    // Description
    if (!asset.description || asset.description.toString().trim() === "") {
        missing.push("Description");
    }

    // Category
    if (!asset.category || asset.category.toString().trim() === "") {
        missing.push("Category");
    }

    // Cost
    try {
        const cost = parseFloat(asset.cost);
        if (isNaN(cost) || cost <= 0) {
            missing.push("Cost ($)");
        }
    } catch (e) {
        missing.push("Cost ($)");
    }

    // Placed in Service
    if (!asset.placedInService || asset.placedInService.toString().trim() === "") {
        missing.push("Placed in Service");
    } else {
        try {
            new Date(asset.placedInService);
        } catch (e) {
            missing.push("Placed in Service");
        }
    }

    return missing;
}

/**
 * Calculate total depreciation by year for multiple assets
 */
function calculateTotalDepreciation(assets, useMidQuarterGlobal = false) {
    const catalog = getCategoryCatalog();
    const allSchedules = [];
    const yearlyTotals = {};

    assets.forEach(asset => {
        const missing = validateAsset(asset);
        if (missing.length > 0) {
            return; // Skip invalid assets
        }

        // Find category info
        const catInfo = catalog.find(cat => cat.category === asset.category);
        if (!catInfo) {
            return; // Skip unknown categories
        }

        const cost = parseFloat(asset.cost);
        const pis = new Date(asset.placedInService);
        
        // Determine life and convention
        const life = asset.customLife && !isNaN(parseFloat(asset.customLife)) 
            ? parseFloat(asset.customLife) 
            : catInfo.classLife;
        
        const convention = asset.conventionOverride && asset.conventionOverride.trim() !== ""
            ? asset.conventionOverride 
            : catInfo.convention;

        const useMidQuarter = (convention === "mid-quarter") || 
                             (useMidQuarterGlobal && convention === "half-year");

        // Build schedule for this asset
        const schedule = buildSLSchedule(
            cost,
            life,
            pis,
            convention === "mid-month" ? "mid-month" : "half-year",
            useMidQuarter
        );

        // Add to all schedules with asset name
        schedule.forEach(item => {
            allSchedules.push({
                year: item.year,
                asset: asset.description,
                deduction: item.deduction
            });

            // Add to yearly totals
            if (yearlyTotals[item.year]) {
                yearlyTotals[item.year] += item.deduction;
            } else {
                yearlyTotals[item.year] = item.deduction;
            }
        });
    });

    // Convert yearly totals to array
    const yearlyArray = Object.entries(yearlyTotals).map(([year, deduction]) => ({
        year: parseInt(year),
        deduction: Math.round(deduction * 100) / 100
    })).sort((a, b) => a.year - b.year);

    return {
        yearlyTotals: yearlyArray,
        assetDetails: allSchedules.sort((a, b) => a.year - b.year || a.asset.localeCompare(b.asset))
    };
}

/**
 * Format currency for display
 */
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
}

/**
 * Format date for input fields
 */
function formatDateForInput(date) {
    if (!date) return '';
    const d = new Date(date);
    return d.getFullYear() + '-' + 
           String(d.getMonth() + 1).padStart(2, '0') + '-' + 
           String(d.getDate()).padStart(2, '0');
}

/**
 * Parse date from various formats
 */
function parseDate(dateStr) {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return isNaN(date.getTime()) ? null : date;
}