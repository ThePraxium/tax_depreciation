# app.py
# Streamlit Depreciation Toolkit for Rental Property Owners
# Run: streamlit run app.py

import datetime as dt
import math
import pandas as pd
import numpy as np
import streamlit as st
import json
from pathlib import Path

# ----------------------------
# Hard coded persistent data
# ----------------------------
APP_DATA_DIR = Path.home() / ".tax_depreciation"   # hard-coded directory
APP_DATA_DIR.mkdir(parents=True, exist_ok=True)
APP_STATE_FILE = APP_DATA_DIR / "state.json"

# ----------------------------
# Helpers
# ----------------------------

MAIN_BUILDING_DESC = "Main Building"

def _ensure_main_building_synced(df: pd.DataFrame,
                                 building_basis_default: float,
                                 building_pis_default: dt.date,
                                 category_to_label: dict) -> pd.DataFrame:
    """
    Ensure there's exactly one 'Main Building' row, tied to Tab 1 values,
    unless the user explicitly overrode it in Tab 3 (tracked via session flag).
    """
    df = df.copy()

    # If there's no Main Building row, create one
    mask = (df["Description"].astype(str).str.strip() == MAIN_BUILDING_DESC)
    if not mask.any():
        df = pd.concat([
            df,
            pd.DataFrame([{
                "Description": MAIN_BUILDING_DESC,
                "Category": category_to_label.get("Structural (Building/Structure)", "Structural (Building/Structure)"),
                "Cost ($)": float(building_basis_default or 0.0),
                "Placed in Service": building_pis_default,
                "Custom Life (yrs)": np.nan,
                "Convention (override)": "",
            }])
        ], ignore_index=True)
        return df

    # If present and NOT overridden, force‑sync cost/date from Tab 1
    if not st.session_state.get("__main_building_overridden__", False):
        idx = df.index[mask][0]
        df.at[idx, "Category"] = category_to_label.get("Structural (Building/Structure)", "Structural (Building/Structure)")
        df.at[idx, "Cost ($)"] = float(building_basis_default or 0.0)
        df.at[idx, "Placed in Service"] = building_pis_default

    return df

# Detect edits to the Main Building row relative to Tab 1
def _differs_from_tab1_main_building(row) -> bool:
    try:
        cost = float(row.get("Cost ($)", 0.0) or 0.0)

        pis_row = _as_date(row.get("Placed in Service"))
        pis_row = dt.date(pis_row.year, pis_row.month, pis_row.day)

        pis_tab1 = _as_date(building_pis_default)
        pis_tab1 = dt.date(pis_tab1.year, pis_tab1.month, pis_tab1.day)

        return not (
            math.isclose(cost, float(building_basis_default or 0.0), rel_tol=0, abs_tol=0.005)
            and pis_row == pis_tab1
        )
    except Exception:
        return True

    
REQUIRED_FIELDS = ["Description", "Category", "Cost ($)", "Placed in Service"]

def _missing_requirements(row) -> list[str]:
    missing = []

    # Description
    if not str(row.get("Description", "")).strip():
        missing.append("Description")

    # Category
    cat_val = row.get("Category", None)
    if cat_val is None or (isinstance(cat_val, str) and not cat_val.strip()):
        missing.append("Category")

    # Cost ($)
    cost_val = row.get("Cost ($)", None)
    try:
        # Treat None, NaN, "", or <= 0 as missing
        if cost_val is None or (isinstance(cost_val, str) and not cost_val.strip()):
            missing.append("Cost ($)")
        else:
            cost_num = float(cost_val)
            if math.isnan(cost_num) or cost_num <= 0:
                missing.append("Cost ($)")
    except Exception:
        missing.append("Cost ($)")

    # Placed in Service
    try:
        pis = row.get("Placed in Service")
        if pis is None or (isinstance(pis, str) and not pis.strip()):
            missing.append("Placed in Service")
        else:
            _ = _as_date(pis)
    except Exception:
        missing.append("Placed in Service")

    return missing

# --- Normalize date column to plain datetime.date for consistency
def _norm_date_cell(v):
    try:
        d = _as_date(v)
        return dt.date(d.year, d.month, d.day)
    except Exception:
        return None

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

def _serialize_date(d):
    if isinstance(d, (dt.date, dt.datetime)):
        return dt.date(d.year, d.month, d.day).isoformat()
    if pd.isna(d) or d in ("", None):
        return None
    return _as_date(d).isoformat()

def _deserialize_date(s):
    if not s:
        return None
    return _as_date(s)

def _assets_to_json(df: pd.DataFrame) -> list:
    if df is None or df.empty:
        return []
    out = []
    for _, r in df.iterrows():
        out.append({
            "Description": str(r.get("Description", "") or "").strip(),
            "Category": str(r.get("Category", "") or "").strip(),
            "Cost ($)": float(r.get("Cost ($)", 0.0) or 0.0),
            "Placed in Service": _serialize_date(r.get("Placed in Service")),
            "Custom Life (yrs)": (float(r.get("Custom Life (yrs)")) if pd.notna(r.get("Custom Life (yrs)")) else None),
            "Convention (override)": (str(r.get("Convention (override)", "") or "").strip()),
        })
    return out

def _assets_from_json(rows: list) -> pd.DataFrame:
    if not rows:
        return pd.DataFrame(columns=[
            "Description", "Category", "Cost ($)", "Placed in Service",
            "Custom Life (yrs)", "Convention (override)"
        ])
    # Convert back, guarding date column
    conv = []
    for r in rows:
        conv.append({
            "Description": r.get("Description", ""),
            "Category": r.get("Category", ""),
            "Cost ($)": float(r.get("Cost ($)", 0.0) or 0.0),
            "Placed in Service": _deserialize_date(r.get("Placed in Service")) or dt.date.today(),
            "Custom Life (yrs)": (float(r["Custom Life (yrs)"]) if r.get("Custom Life (yrs)") not in (None, "",) else np.nan),
            "Convention (override)": r.get("Convention (override)", ""),
        })
    return pd.DataFrame(conv)

def _load_state():
    if not APP_STATE_FILE.exists():
        return {}
    try:
        with open(APP_STATE_FILE, "r") as f:
            data = json.load(f)
        return data
    except Exception:
        return {}

def _save_state(state: dict):
    try:
        with open(APP_STATE_FILE, "w") as f:
            json.dump(state, f, indent=2)
        return True
    except Exception:
        return False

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
# Load Persisted data or defaults
# ----------------------------
_saved = _load_state()

# Tab 1 widget defaults (fall back to your current hard-coded values)
PP_DEFAULT        = float(_saved.get("tab1", {}).get("purchase_price", 400000.0))
LAND_AMT_DEFAULT  = float(_saved.get("tab1", {}).get("land_amount", 100000.0))
LAND_PCT_DEFAULT  = str(_saved.get("tab1", {}).get("land_percent", "") or "")
CLOSING_DEFAULT   = float(_saved.get("tab1", {}).get("closing_costs", 6000.0))
IMPR_DEFAULT      = float(_saved.get("tab1", {}).get("init_improvements", 0.0))
PIS_DEFAULT       = _deserialize_date(_saved.get("tab1", {}).get("pis_date")) or dt.date.today()

# Tab 3 assets defaults (if present)
ASSETS_DEFAULT = _assets_from_json(_saved.get("tab3", {}).get("assets", []))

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
            pp = st.number_input("Purchase Price ($)", min_value=0.0, value=PP_DEFAULT, step=1000.0, format="%.2f")
            land_amt = st.number_input("Land Value ($)", min_value=0.0, value=LAND_AMT_DEFAULT, step=1000.0, format="%.2f")
        with c2:
            land_pct = st.text_input("OR Land Percent (%) — optional; overrides $ if provided", value=LAND_PCT_DEFAULT)
            closing = st.number_input("Capitalizable Closing Costs ($)", min_value=0.0, value=CLOSING_DEFAULT, step=500.0, format="%.2f")
        with c3:
            init_impr = st.number_input("Initial Capital Improvements at/near Purchase ($)", min_value=0.0, value=IMPR_DEFAULT, step=500.0, format="%.2f")
            pis_date = st.date_input("Placed‑in‑Service Date (Building)", value=PIS_DEFAULT)
        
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

    # --- Controls
    use_mq_global = st.toggle("Apply mid‑quarter convention for 5/15‑year property (approx.)", value=False)

    # Pull defaults from Tab 1 if available
    building_basis_default = float(st.session_state.get("__building_basis__", 300000.0))
    building_pis_default = st.session_state.get("__building_pis__", dt.date(dt.date.today().year, 8, 1))

    # Ensure constant exists
    try:
        MAIN_BUILDING_DESC
    except NameError:
        MAIN_BUILDING_DESC = "Main Building"

    # --- Catalog with example-rich labels
    catalog = _category_catalog()

    def _example_preview(s: str, n=3):
        parts = [p.strip() for p in (s or "").split(",")]
        return ", ".join(parts[:n]) if parts else ""

    if "Label" not in catalog.columns:
        catalog["Label"] = catalog.apply(
            lambda r: f"{r['Category']} — e.g., {_example_preview(r['Examples'])}",
            axis=1
        )

    label_to_category = dict(zip(catalog["Label"], catalog["Category"]))
    category_to_label = dict(zip(catalog["Category"], catalog["Label"]))

    # --- Build initial default rows (from saved state or canned)
    if ASSETS_DEFAULT is not None and not ASSETS_DEFAULT.empty:
        default_rows = ASSETS_DEFAULT
    else:
        default_rows = pd.DataFrame({
            "Description": [MAIN_BUILDING_DESC, "Driveway Repave", "Fridge"],
            "Category": [
                category_to_label["Structural (Building/Structure)"],
                category_to_label["Land Improvements"],
                category_to_label["Appliances & Equipment"],
            ],
            "Cost ($)": [float(building_basis_default), 8000.00, 1200.00],
            "Placed in Service": [
                building_pis_default,
                dt.date(dt.date.today().year, 9, 15),
                dt.date(dt.date.today().year, 7, 10)
            ],
            "Custom Life (yrs)": [np.nan, np.nan, np.nan],
            "Convention (override)": ["" , "" , ""],
        })

    # Ensure Tab 1 propagates into Main Building unless overridden (first pass)
    default_rows = _ensure_main_building_synced(
        default_rows, building_basis_default, building_pis_default, category_to_label
    )

    # --- Backing store for the editor (crucial so buttons can mutate data)
    if "assets_df" not in st.session_state:
        st.session_state.assets_df = default_rows.copy()
    else:
        # Keep Main Building synced unless overridden this session
        st.session_state.assets_df = _ensure_main_building_synced(
            st.session_state.assets_df, building_basis_default, building_pis_default, category_to_label
        )

    st.markdown("#### Asset Input")
    st.caption("Enter at least one complete asset with: **Description**, **Category**, **Cost ($) > 0**, and **Placed in Service** date.")

    # Render editor from session state and write back the edited result
    assets = st.data_editor(
        st.session_state.assets_df,
        key="assets_editor",
        num_rows="dynamic",
        use_container_width=True,
        column_config={
            "Description": st.column_config.TextColumn(
                label="Description (required)",
                required=True
            ),
            "Category": st.column_config.SelectboxColumn(
                label="Category (required)",
                options=catalog["Label"].tolist(),
                help="Pick a broad category. The label previews examples; see the Details panel for full notes."
            ),
            "Cost ($)": st.column_config.NumberColumn(
                label="Cost ($) (required)",
                min_value=0.0, step=100.0, format="%.2f",
                help="Must be > 0 to be included."
            ),
            "Placed in Service": st.column_config.DateColumn(
                label="Placed in Service (required)"
            ),
            "Custom Life (yrs)": st.column_config.NumberColumn(help="Optional: overrides category class life."),
            "Convention (override)": st.column_config.SelectboxColumn(
                options=["", "mid-month", "half-year", "mid-quarter"],
                help="Optional: overrides category convention."
            ),
        }
    )
    # Save edits back to session backing store
    st.session_state.assets_df = assets

    if "Placed in Service" in st.session_state.assets_df.columns:
        st.session_state.assets_df["Placed in Service"] = (
            st.session_state.assets_df["Placed in Service"].apply(_norm_date_cell)
        )

    assets_df = st.session_state.assets_df  # convenience alias
    mb_mask = (assets_df["Description"].astype(str).str.strip() == MAIN_BUILDING_DESC)
    if mb_mask.any():
        mb_row = assets_df.loc[mb_mask].iloc[0]
        user_changed_mb = _differs_from_tab1_main_building(mb_row)

        if user_changed_mb:
            st.session_state["__main_building_overridden__"] = True

            warn_col1, warn_col2 = st.columns([4,1])
            with warn_col1:
                st.warning(
                    "You edited **Main Building** in the scheduler. "
                    "For consistency, change building **basis** and **placed‑in‑service date** in **Overview & Depreciable Basis**. "
                    "Otherwise, this row is now treated as an override."
                )
            with warn_col2:
                if st.button("Use Tab 1 values", key="revert_mb_to_tab1"):
                    df = st.session_state.assets_df.copy()
                    idxs = df.index[mb_mask]
                    if len(idxs) > 0:
                        i = idxs[0]
                        df.at[i, "Category"] = category_to_label.get("Structural (Building/Structure)", "Structural (Building/Structure)")
                        # enforce date as datetime.date
                        pis_date_norm = _as_date(building_pis_default)
                        pis_date_norm = dt.date(pis_date_norm.year, pis_date_norm.month, pis_date_norm.day)
                        df.at[i, "Placed in Service"] = pis_date_norm
                        df.at[i, "Cost ($)"] = float(building_basis_default or 0.0)

                        # one more normalization pass to be extra safe
                        if "Placed in Service" in df.columns:
                            df["Placed in Service"] = df["Placed in Service"].apply(_norm_date_cell)

                        st.session_state.assets_df = df
                        st.session_state["__main_building_overridden__"] = False
                        st.rerun()
        else:
            if st.session_state.get("__main_building_overridden__", False):
                st.session_state["__main_building_overridden__"] = False

    # --- Autosave (from session df)
    if "last_autosave" not in st.session_state:
        st.session_state["last_autosave"] = 0

    _current_state = {
        "tab1": {
            "purchase_price": pp,
            "land_amount": land_amt,
            "land_percent": land_pct,
            "closing_costs": closing,
            "init_improvements": init_impr,
            "pis_date": _serialize_date(pis_date),
        },
        "tab3": {
            "assets": _assets_to_json(st.session_state.assets_df),
        }
    }
    payload = json.dumps(_current_state, sort_keys=True)
    if payload != st.session_state.get("last_autosave_payload", ""):
        _save_state(_current_state)
        st.session_state["last_autosave_payload"] = payload

    # --- Gating: require complete rows
    missing_list = assets_df.apply(_missing_requirements, axis=1)
    valid_mask = missing_list.apply(lambda m: len(m) == 0)

    complete_assets = assets_df[valid_mask].copy()
    incomplete_assets = assets_df[~valid_mask].copy()

    if complete_assets.empty:
        st.info(
            "To generate schedules, please enter **at least one** asset with "
            "**Description**, **Category**, **Cost ($) > 0**, and a **Placed in Service** date."
        )
        if not assets_df.empty:
            status_df = pd.DataFrame({
                "Row #": np.arange(1, len(assets_df) + 1),
                "Missing required fields": missing_list.apply(lambda m: ", ".join(m) if m else "—")
            })
            with st.expander("Row completeness checklist (expand)"):
                st.dataframe(status_df, use_container_width=True)
        st.stop()
    else:
        if not incomplete_assets.empty:
            st.warning(
                f"{len(incomplete_assets)} row(s) are incomplete and were **ignored**. "
                "Fill the required fields to include them."
            )
            status_df = pd.DataFrame({
                "Row #": incomplete_assets.index.to_series().add(1).tolist(),
                "Missing required fields": missing_list[~valid_mask].apply(lambda m: ", ".join(m))
            })
            with st.expander("Incomplete rows (what’s missing?)", expanded=False):
                st.dataframe(status_df, use_container_width=True)

    # --- Build per-asset schedules and aggregate (from complete rows only)
    schedules = []
    for _, row in complete_assets.dropna(subset=["Description", "Category"]).iterrows():
        desc = str(row["Description"]).strip()
        selected_label = str(row["Category"]).strip()
        base_cat = label_to_category.get(selected_label, selected_label)  # map label → base category

        cost = float(row.get("Cost ($)", 0.0) or 0.0)
        pis = _as_date(row["Placed in Service"])

        # category defaults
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
