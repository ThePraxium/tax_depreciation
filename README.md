# Rental Property Depreciation Toolkit

This Streamlit app helps rental property owners calculate and visualize depreciation schedules for buildings and improvements in compliance with U.S. tax rules.  
It includes a depreciable basis calculator, a reference guide to common MACRS property classes, and a multi-asset depreciation scheduler with yearly breakdowns and bar charts.  
Designed for ease of use, the tool supports mid-month, half-year, and optional mid-quarter conventions.

---

## Features

- **Depreciable basis calculator**: Separates land from building, adds allocable closing costs and initial improvements, computes first‑year (mid‑month) and full‑year amounts.
- **Class lives reference**: Quick lookup for typical MACRS classes (27.5‑year building/roof, 15‑year land improvements, 5‑year appliances/equipment) with default conventions.
- **Depreciation scheduler**: Enter multiple assets with in‑service dates; generates **annual deduction table** and **bar chart** (expandable/ collapsible).
- **Conventions applied by default**: Mid‑month for 27.5‑year real property; half‑year for 5‑/15‑year property, with an optional mid‑quarter toggle.
- **Session‑aware defaults**: Scheduler can prefill the main building using the basis and placed‑in‑service date you entered in the calculator.


<details>
<summary>Click left arrow for info on MACRS Conventions (Quick Primer)</summary>

- **Mid‑Month (required for real property)**: Residential rental buildings and structural components (e.g., roofs) are depreciated over **27.5 years** using mid‑month. First year is prorated based on the month placed in service; last year takes the remainder.
- **Half‑Year (default for most personal property)**: Appliances, equipment, many fixtures, and most **15‑year land improvements** (e.g., fences, driveways) use half‑year—roughly a half year in the first and last years.
- **Mid‑Quarter Rule (personal property only)**: If **>40%** of total personal property basis is placed in service in **Q4**, the mid‑quarter convention applies by quarter instead of half‑year. (This app offers an optional toggle/approximation.)

> **Note**: This tool uses straight‑line (SL) for simplicity and does not automatically test for mid‑quarter or apply bonus depreciation unless you enable/tune those options. Always confirm edge cases with your tax advisor.
</details>

---



## Usage

1. Create and activate a Python virtual environment:

    ```bash
    python3 -m venv venv
    . ./venv/bin/activate #On Windows use: .venv\Scripts\activate
    ```

1. Install dependencies 

    ```bash
    pip install -r requirements.txt
    ```

1. Run the app:

    ```bash
    streamlit run app.py
    ```
