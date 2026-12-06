import streamlit as st
import folium
from streamlit_folium import st_folium
import pandas as pd
from data_generator import load_pilot_assets
from ai_engine import train_vulnerability_model, score_assets, simulate_budget

st.set_page_config(page_title="KaniNilam | Panchayat Digital Twin", layout="wide")

# Initialize persistent session state
if "assets_df" not in st.session_state:
    st.session_state.assets_df = load_pilot_assets()
if "model" not in st.session_state:
    st.session_state.model = train_vulnerability_model()

# Sidebar: Role-Based Access & Filters
st.sidebar.title("KaniNilam (KKH-25)")
st.sidebar.caption("DRDA Kanniyakumari • Pilot: Thovalai Panchayat")

role = st.sidebar.selectbox(
    "Active Governance Role",
    ["DRDA Project Director", "Block Development Officer (BDO)", "Village Panchayat Secretary"],
)
selected_types = st.sidebar.multiselect(
    "Filter Asset Layers",
    options=sorted(st.session_state.assets_df["type"].unique()),
    default=sorted(st.session_state.assets_df["type"].unique()),
)

# Run AI Vulnerability Engine
scored_df = score_assets(st.session_state.assets_df, st.session_state.model)
filtered_df = scored_df[scored_df["type"].isin(selected_types)]

# Header KPIs
st.title("KaniNilam — Panchayat Infrastructure Digital Twin")
c1, c2, c3, c4 = st.columns(4)
c1.metric("Mapped Assets", len(filtered_df))
c2.metric("Critical Assets", int((filtered_df["condition"] == "Critical").sum()))
c3.metric("Avg Vulnerability Index", f"{filtered_df['vulnerability_score'].mean():.1f} / 100")
c4.metric("Est. Backlog Cost", f"₹{filtered_df[filtered_df['condition']!='Good']['est_repair_lakh'].sum():.1f} L")

tab_map, tab_sim, tab_field = st.tabs([
    "1. Live Spatial Digital Twin",
    "2. AI What-If Budget Simulator",
    "3. Field-to-Twin Mobile Sync",
])

# --- TAB 1: INTERACTIVE DIGITAL TWIN MAP ---
with tab_map:
    col_map, col_table = st.columns([3, 2])
    with col_map:
        m = folium.Map(location=[8.2290, 77.5060], zoom_start=15, tiles="OpenStreetMap")
        color_map = {"Good": "green", "Needs Repair": "orange", "Critical": "red"}

        for _, row in filtered_df.iterrows():
            popup_html = f"""
            <b>{row['name']}</b><br>
            Type: {row['type']} ({row['ward']})<br>
            Condition: <b>{row['condition']}</b><br>
            AI Risk Score: <b>{row['vulnerability_score']}/100</b><br>
            Pop. Served: {row['pop_served']} | Repair: ₹{row['est_repair_lakh']}L
            """
            folium.CircleMarker(
                location=[row["lat"], row["lon"]],
                radius=9 if row["condition"] == "Critical" else 7,
                color=color_map.get(row["condition"], "blue"),
                fill=True,
                fill_opacity=0.8,
                popup=folium.Popup(popup_html, max_width=260),
                tooltip=f"{row['name']} ({row['vulnerability_score']})",
            ).add_to(m)

        st_folium(m, width="100%", height=500)

    with col_table:
        st.subheader("AI Priority Queue")
        st.dataframe(
            filtered_df[["asset_id", "name", "ward", "condition", "vulnerability_score", "est_repair_lakh"]],
            use_container_width=True,
            hide_index=True,
        )

# --- TAB 2: WHAT-IF BUDGET SIMULATOR ---
with tab_sim:
    if role == "Village Panchayat Secretary":
        st.info("Viewing in read-only mode. Budget sanctioning is enabled for BDO and DRDA Project Director roles.")

    s1, s2 = st.columns([2, 1])
    budget = s1.slider("Available Annual Grant / Allocation (₹ Lakhs)", 2.0, 40.0, 15.0, step=0.5)
    focus = s2.selectbox("Sector Priority", ["All"] + sorted(scored_df["type"].unique()))

    selected_ids, spent, projected = simulate_budget(scored_df, budget, focus)
    before_avg = scored_df["vulnerability_score"].mean()
    after_avg = projected["projected_score"].mean()
    beneficiaries = int(scored_df[scored_df["asset_id"].isin(selected_ids)]["pop_served"].sum())

    m1, m2, m3 = st.columns(3)
    m1.metric("Works Funded", len(selected_ids), f"₹{spent}L / ₹{budget}L used")
    m2.metric("Projected Village Risk", f"{after_avg:.1f} / 100", f"-{before_avg - after_avg:.1f} pts", delta_color="inverse")
    m3.metric("Citizens Directly Impacted", f"{beneficiaries:,}")

    st.subheader("AI-Recommended Sanction List (Maximized Risk Reduction per Rupee)")
    rec_df = projected[projected["asset_id"].isin(selected_ids)][
        ["asset_id", "name", "type", "ward", "est_repair_lakh", "vulnerability_score", "projected_score"]
    ]
    st.dataframe(rec_df, use_container_width=True, hide_index=True)

# --- TAB 3: FIELD-TO-TWIN MOBILE SYNC ---
with tab_field:
    st.subheader("Field Inspection Update (Offline-Ready Sync)")
    with st.form("field_update_form"):
        target_id = st.selectbox("Select Asset to Inspect", st.session_state.assets_df["asset_id"].tolist())
        new_cond = st.selectbox("Observed Condition", ["Good", "Needs Repair", "Critical"])
        new_cost = st.number_input("Updated Repair Estimate (₹ Lakhs)", min_value=0.5, max_value=50.0, value=4.0, step=0.5)
        photo = st.file_uploader("Upload Geo-Tagged Field Photo", type=["jpg", "jpeg", "png"])
        submitted = st.form_submit_button("Sync to Digital Twin")

        if submitted:
            idx = st.session_state.assets_df["asset_id"] == target_id
            st.session_state.assets_df.loc[idx, "condition"] = new_cond
            st.session_state.assets_df.loc[idx, "est_repair_lakh"] = new_cost
            st.session_state.assets_df.loc[idx, "months_since_maint"] = 0 if new_cond == "Good" else 36
            st.success(f"Synced {target_id} ({new_cond}) to live Digital Twin! Switch to Tab 1 to see the updated map & AI score.")
            st.rerun()