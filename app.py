# app.py
# Streamlit Depreciation Toolkit for Rental Property Owners
# Run: streamlit run app.py

import datetime as dt
import math
import pandas as pd
import numpy as np
import streamlit as st

# ----------------------------
# Helpers
# ----------------------------

@st.cache_data
def _category_catalog():
    """
    Broad, tax-aligned categories for residential rentals.
    Notes:
      • Building-wide HVAC (furnace/condenser/ducts) is structural (27.5 yrs).
      • Window/portable A/C is 5-year personal property.
      • Decks attached/structural to the dwelling are generally 27.5; freestanding/site decks are often 15-year land improvements.
    """
    rows = [
        # Category, Class Life (yrs), Convention, Notes, Examples
        ("Structural (Building/Structure)",
         27.5, "mid-month",
         "Residential rental real property (MACRS SL). Integral, permanent building components.",
         "Roof, siding, windows/exterior doors, foundation, load-bearing walls, plumbing/wiring, building-wide HVAC (furnace, condenser, ductwork)"),

        ("Interior Structural Components",
         27.5, "mid-month",
         "Permanent interior elements treated as part of the building.",
         "Drywall/plaster, permanently attached hardwood/tile, interior doors/trim, built-in cabinetry/vanities, stairways"),

        ("Land Improvements",
         15.0, "half-year",
         "Improvements to the site, not part of the building structure.",
         "Driveway/parking pad, fences, retaining walls, patios/walkways, freestanding/yard decks, exterior lighting, irrigation"),

        ("Site Utilities (Exterior)",
         15.0, "half-year",
         "Utility infrastructure on the property grounds (outside the building envelope).",
         "Site electrical to outbuildings, exterior water/sewer lines on lot, storm drainage, irrigation controllers"),

        ("Appliances & Equipment",
         5.0, "half-year",
         "Movable personal property; not integral to the building.",
         "Refrigerator, range/oven, microwave, dishwasher (portable or easily removable), washer/dryer, window/portable A/C, dehumidifier"),

        ("Furniture & Fixtures",
         5.0, "half-year",
         "Furnishings and non-structural fixtures removable without damage.",
         "Beds, sofas, tables/chairs, lamps, blinds/shades, freestanding shelves, area rugs"),

        ("Low-Voltage / Security / Telecom",
         5.0, "half-year",
         "Specialty electronics not integral to building structure.",
         "Security/alarm panels & sensors, cameras/NVR, doorbell cams, structured cabling, Wi‑Fi access points, intercoms"),

        ("Dedicated/Unit-Specific Mechanical",
         5.0, "half-year",
         "Mechanical/electrical serving a distinct space and not building-wide; facts matter.",
         "Mini-split for one room, through‑wall A/C (non‑central), dedicated exhaust or make‑up air for a room"),

        ("Power Generation / Specialty Equipment",
         5.0, "half-year",
         "Certain equipment may fall in 5–7 year classes; verify facts and predominant use.",
         "Standby generator, water pumps for wells, dedicated compressors"),

        ("Solar Energy Property",
         5.0, "half-year",
         "Renewable energy property (MACRS 5-yr). Separate credits may apply; consult advisor.",
         "PV panels, inverters, racking (serving the rental)"),

        ("Floor Coverings – Personal Property",
         5.0, "half-year",
         "Removable coverings typically treated as personal property.",
         "Carpet, floating/LVP click‑lock (not glued as structural)"),

        ("Flooring – Structural",
         27.5, "mid-month",
         "Permanent flooring treated as part of the building.",
         "Nailed/glued hardwood, tile set in mortar, glued sheet vinyl integral to subfloor"),
    ]

    return pd.DataFrame(rows, columns=["Category", "Class Life (yrs)", "Convention", "Notes", "Examples"])


def _as_date(s):
    if isinstance(s, (dt.date, dt.datetime)):
        return dt.date(s.year, s.month, s.day)
    return dt.date.fromisoformat(str(s))

def determine_quarter(d: dt.date) -> int:
    return (d.month - 1)//3 + 1

def mid_month_first_fraction(placed_in_service_date: dt.date) -> float:
    """
    Mid-month convention (real property):
    First-year fraction = ((12 - month) + 0.5) / 12
    Example: Aug (8) => (12 - 8 + 0.5)/12 = 4.5/12
    """
    m = placed_in_service_date.month
    return ((12 - m) + 0.5) / 12.0

def mid_quarter_first_fraction(q: int) -> float:
    """
    Simple mid-quarter approximation for first-year fraction (personal property).
    """
    return {1: 10.5/12, 2: 7.5/12, 3: 4.5/12, 4: 1.5/12}[q]

def build_sl_schedule(cost, life_years, placed_in_service, convention="half-year",
                      use_mid_quarter=False):
    """
    Deterministic straight-line schedule with correct first/middle/last-year fractions.
    - 'mid-month' (real property) -> first_frac per month; N_full = floor(L)-1; last = L - (N_full + first)
    - 'half-year' (personal property) -> first=0.5 OR mid-quarter fraction; same N_full formula; last computed to close exactly.
    Ensures the schedule ends cleanly with no trailing sliver years.
    """
    cost = float(cost)
    if cost <= 0:
        return pd.DataFrame(columns=["Year", "Deduction"])

    life_years = float(life_years)
    pis = _as_date(placed_in_service)
    start_year = pis.year
    full_year = cost / life_years

    # First-year fraction
    if convention == "mid-month":
        first_frac = mid_month_first_fraction(pis)
    else:
        if use_mid_quarter:
            q = determine_quarter(pis)
            first_frac = mid_quarter_first_fraction(q)
        else:
            first_frac = 0.5

    # Number of full years between first and last
    remaining = life_years - first_frac
    # tiny epsilon to avoid float edge cases like 4.0000000002
    n_full = int(math.floor(remaining - 1e-9))
    last_frac = remaining - n_full
    last_frac = max(0.0, last_frac)
    # Guard tiny float noise
    last_frac = max(0.0, last_frac)

    rows = []
    # Year 1
    rows.append({"Year": start_year, "Deduction": round(full_year * first_frac, 2)})
    # Middle full years
    for i in range(1, n_full + 1):
        rows.append({"Year": start_year + i, "Deduction": round(full_year, 2)})
    # Final year
    if last_frac > 0:
        rows.append({"Year": start_year + n_full + 1, "Deduction": round(full_year * last_frac, 2)})

    df = pd.DataFrame(rows).groupby("Year", as_index=False).sum()
    # Round for display
    df["Deduction"] = df["Deduction"].round(2)
    return df

def depreciable_basis(purchase_price, land_value_amount=None, land_percent=None,
                      allocable_closing_costs=0.0, initial_cap_improvements=0.0):
    """
    Compute depreciable basis for residential rental building.
    land_value can be given as $ or percent (0-100). Percent wins if both given.
    """
    purchase_price = float(purchase_price or 0)
    allocable_closing_costs = float(allocable_closing_costs or 0)
    initial_cap_improvements = float(initial_cap_improvements or 0)

    if land_percent is not None and str(land_percent).strip() != "":
        land_percent = float(land_percent)/100.0
        land_value = purchase_price * land_percent
    else:
        land_value = float(land_value_amount or 0)

    building_portion = max(0.0, purchase_price - land_value)
    basis = building_portion + allocable_closing_costs + initial_cap_improvements
    return {
        "Land value": land_value,
        "Building portion": building_portion,
        "Allocable closing costs": allocable_closing_costs,
        "Initial capital improvements": initial_cap_improvements,
        "Depreciable basis": basis
    }

# ----------------------------
# UI
# ----------------------------

st.set_page_config(page_title="🏠 Rental Property Depreciation Toolkit", layout="wide")
st.title("🏠 Rental Property Depreciation Toolkit")

tab1, tab2, tab3 = st.tabs([
    "Overview & Depreciable Basis",
    "Class Lives & Examples",
    "Depreciation Scheduler"
])

# ----------------------------
# Tab 1: Overview + Basis Calculator
# ----------------------------
with tab1:
    st.subheader("What is Depreciation?")
    st.markdown(
        """
**Depreciation** is how you recover the cost of income‑producing property over its useful life.
For **residential rental** buildings, you generally use **MACRS straight‑line over 27.5 years** with a **mid‑month convention**.
You deduct a portion each year instead of expensing everything at once.

**Initial depreciable basis (building):**
- Start with **purchase price**.
- Subtract **land value** (land isn’t depreciable).
- **Add** capitalizable **closing costs** (e.g., recording/title fees allocable to acquisition).
- **Add** initial **capital improvements** placed in service (e.g., new HVAC at closing).

That total is your **depreciable basis** for the building/structure (27.5‑year property).
        """
    )

    with st.expander("🧮 Depreciable Basis Calculator (Building)"):
        c1, c2, c3 = st.columns(3)
        with c1:
            pp = st.number_input("Purchase Price ($)", min_value=0.0, value=400000.0, step=1000.0, format="%.2f")
            land_amt = st.number_input("Land Value ($)", min_value=0.0, value=100000.0, step=1000.0, format="%.2f")
        with c2:
            land_pct = st.text_input("OR Land Percent (%) — optional; overrides $ if provided", value="")
            closing = st.number_input("Capitalizable Closing Costs ($)", min_value=0.0, value=6000.0, step=500.0, format="%.2f")
        with c3:
            init_impr = st.number_input("Initial Capital Improvements at/near Purchase ($)", min_value=0.0, value=0.0, step=500.0, format="%.2f")
            pis_date = st.date_input("Placed‑in‑Service Date (Building)", value=dt.date.today())

        basis_info = depreciable_basis(pp, land_amt, land_pct if land_pct.strip() else None, closing, init_impr)
        basis = basis_info["Depreciable basis"]

        st.markdown("#### Results")
        st.write(pd.DataFrame([basis_info]).T.rename(columns={0: "Amount ($)"}))

        annual_full = round(basis / 27.5, 2) if basis > 0 else 0.0
        st.metric(label="Full-Year Straight-Line Amount (27.5 yrs)", value=f"${annual_full:,.2f}")

        first_frac = mid_month_first_fraction(pis_date)
        first_year = round(annual_full * first_frac, 2)
        st.caption(f"Mid-month first-year fraction for {pis_date.strftime('%b %Y')}: {first_frac:.4f}")
        st.metric(label="Estimated First-Year (mid-month)", value=f"${first_year:,.2f}")

        # 👉 Make Tab 1 values available to Tab 3 as defaults
        st.session_state["__building_basis__"] = float(basis)
        st.session_state["__building_pis__"] = _as_date(pis_date)

# ----------------------------
# Tab 2: Class Lives & Examples
# ----------------------------
with tab2:
    st.subheader("Common Depreciation Categories (MACRS)")
    st.markdown(
        """
Typical **class lives** and **conventions** for residential rentals:

- **Residential Building / Structure:** 27.5 years, **mid‑month**.
- **Roof (structural):** 27.5 years, **mid‑month**.
- **Land Improvements** *(fence, driveway, retaining wall, certain landscaping)*: **15 years**, usually **half‑year**.
- **Appliances / Equipment** *(stove, fridge, washer/dryer, window A/C, many fixtures)*: **5 years**, **half‑year**.
- **Flooring / Carpet:** commonly **5 years**, **half‑year** (facts matter; some flooring may be structural).
- **Driveway sealing/repaving:** often **15 years** (land improvement). Minor patching may be a **repair** (currently deductible).
        """
    )
    catalog = _category_catalog()
    st.dataframe(catalog, use_container_width=True)

# ----------------------------
# Tab 3: Depreciation Scheduler (now uses Tab 1 values by default)
# ----------------------------
with tab3:
    st.subheader("Multi-Asset Depreciation Calculator & Schedule")

    st.markdown(
        """
Enter one or more assets placed in service. We’ll compute the **per‑year depreciation** and a **total bar chart**.

**Assumptions by default:**
- Straight‑line (SL).
- 27.5‑year assets use **mid‑month**.
- 5‑year and 15‑year assets use **half‑year**.
- Optional **mid‑quarter** toggle for personal property (approximation).
        """
    )

    use_mq_global = st.toggle("Apply mid‑quarter convention for 5/15‑year property (approx.)", value=False)

    # Pull defaults from Tab 1 if available
    building_basis_default = float(st.session_state.get("__building_basis__", 300000.0))
    building_pis_default = st.session_state.get("__building_pis__", dt.date(dt.date.today().year, 8, 1))

    # Build human-friendly labels that preview a few examples
    catalog = _category_catalog()
    def _example_preview(s: str, n=3):
        parts = [p.strip() for p in (s or "").split(",")]
        return ", ".join(parts[:n]) if parts else ""

    catalog["Label"] = catalog.apply(
        lambda r: f"{r['Category']} — e.g., {_example_preview(r['Examples'])}", axis=1
        )

    # Maps to resolve between UI label and canonical category
    label_to_category = dict(zip(catalog["Label"], catalog["Category"]))
    category_to_label = dict(zip(catalog["Category"], catalog["Label"]))

    # Default rows now reflect Tab 1 values for the main building
    default_rows = pd.DataFrame({
    "Description": ["Main Building", "Driveway Repave", "Fridge"],
    "Category": [
        category_to_label["Structural (Building/Structure)"],
        category_to_label["Land Improvements"],
        category_to_label["Appliances & Equipment"],
    ],
    "Cost ($)": [float(building_basis_default), 8000.00, 1200.00],
    "Placed in Service": [building_pis_default, dt.date(dt.date.today().year, 9, 15), dt.date(dt.date.today().year, 7, 10)],
    "Custom Life (yrs)": [np.nan, np.nan, np.nan],
    "Convention (override)": ["" , "" , ""],
    })

    st.markdown("#### Asset Input")
    st.caption("Tip: Add rows, edit dates, and (optionally) set a custom life or convention override per asset.")
    assets = st.data_editor(
        default_rows,
        num_rows="dynamic",
        use_container_width=True,
        column_config={
            "Description": st.column_config.TextColumn(required=True),
            "Category": st.column_config.SelectboxColumn(
                options=catalog["Label"].tolist(),
                help="Pick a broad category. The label previews examples; see the Details panel on the right for full notes."
            ),
            "Cost ($)": st.column_config.NumberColumn(min_value=0.0, step=100.0, format="%.2f"),
            "Placed in Service": st.column_config.DateColumn(),
            "Custom Life (yrs)": st.column_config.NumberColumn(help="Optional: overrides category class life."),
            "Convention (override)": st.column_config.SelectboxColumn(
                options=["", "mid-month", "half-year", "mid-quarter"],
                help="Optional: overrides category convention."
            ),
        }
    )

    # Build per-asset schedules and aggregate
    schedules = []
    for _, row in assets.dropna(subset=["Description", "Category"]).iterrows():
        desc = str(row["Description"]).strip()
        selected_label = str(row["Category"]).strip()
        base_cat = label_to_category.get(selected_label, selected_label)  # fallback safe

        cost = float(row.get("Cost ($)", 0.0) or 0.0)
        if cost <= 0 or not desc:
            continue

        pis = _as_date(row["Placed in Service"])
        # category defaults (use base_cat here)
        cat_row = catalog.loc[catalog["Category"] == base_cat].iloc[0]
        life = float(row["Custom Life (yrs)"]) if pd.notna(row.get("Custom Life (yrs)")) else float(cat_row["Class Life (yrs)"])

        conv_override = (row.get("Convention (override)", "") or "").strip()
        conv = conv_override if conv_override else str(cat_row["Convention"])

        use_mq_asset = (conv == "mid-quarter") or (use_mq_global and conv == "half-year")

        sch = build_sl_schedule(
            cost=cost,
            life_years=life,
            placed_in_service=pis,
            convention=("mid-month" if conv == "mid-month" else "half-year"),
            use_mid_quarter=use_mq_asset
        )
        sch["Asset"] = desc
        schedules.append(sch)

    if not schedules:
        st.info("Add at least one asset with a positive cost to see results.")
    else:
        all_sched = pd.concat(schedules, ignore_index=True)
        pivot = all_sched.pivot_table(index="Year", values="Deduction", aggfunc="sum").reset_index()
        pivot["Deduction"] = pivot["Deduction"].round(2)

        with st.expander("📅 Depreciation by Year (expand)", expanded=False):
            st.dataframe(pivot, use_container_width=True)
        st.bar_chart(pivot.set_index("Year"))

        with st.expander("🔎 Per‑Asset Detail (expand)", expanded=False):
            st.dataframe(all_sched.sort_values(["Year","Asset"]), use_container_width=True)


# ----------------------------
# Footer / Disclaimers
# ----------------------------
st.markdown(
    """
---
**Disclaimers & Tips**

- This tool is for educational purposes only and simplifies MACRS computations. 
- Uses **straight‑line**; applies **mid‑month** for 27.5‑year real property and **half‑year** (or optional **mid‑quarter**) for 5‑/15‑year property.
- This simplifies MACRS (no automatic mid‑quarter testing or bonus). For exact compliance, consult your tax pro.
- **Repairs vs. Improvements**: If a cost is a repair (not an improvement), you may expense it instead of depreciating.
- Always retain documentation and consult your tax advisor for edge cases (partial dispositions, improvements vs. repairs, Safe Harbors, etc.).
- The calculations and tax information provided are not professional tax advice and should not be considered as such. 
- For official tax advice, please consult a qualified tax professional, certified public accountant (CPA), or the appropriate tax authorities.
- The accuracy of calculations cannot be guaranteed, and users are responsible for verifying all tax-related information with official sources.
    """
)
