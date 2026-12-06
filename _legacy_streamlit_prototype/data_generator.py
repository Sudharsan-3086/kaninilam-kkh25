import pandas as pd
import numpy as np

def load_pilot_assets() -> pd.DataFrame:
    """Returns realistic synthetic asset data for Thovalai Village Panchayat."""
    data = [
        # id, name, type, ward, lat, lon, age_yrs, months_since_maint, condition, pop_served, est_repair_lakh, coastal_rain_factor
        ("KK-THV-01", "Main Bazaar BT Road (1.2 km)", "Road", "Ward 1", 8.2305, 77.5052, 9, 34, "Critical", 1450, 8.5, 0.85),
        ("KK-THV-02", "Thovalai North OHT (60,000L)", "OHT (Water)", "Ward 2", 8.2328, 77.5078, 16, 42, "Critical", 2100, 6.2, 0.78),
        ("KK-THV-03", "Anganwadi Centre #2", "Anganwadi", "Ward 2", 8.2314, 77.5091, 11, 22, "Needs Repair", 180, 3.0, 0.65),
        ("KK-THV-04", "Panchayat Union Primary School", "Public Building", "Ward 3", 8.2281, 77.5045, 7, 10, "Good", 420, 1.5, 0.50),
        ("KK-THV-05", "East Colony Drainage Channel", "Drainage", "Ward 4", 8.2265, 77.5088, 12, 38, "Critical", 980, 4.8, 0.92),
        ("KK-THV-06", "Temple Tank & Bund", "Water Body", "Ward 1", 8.2292, 77.5021, 20, 28, "Needs Repair", 1600, 5.5, 0.80),
        ("KK-THV-07", "Solar Streetlight Cluster A (18 poles)", "Streetlight", "Ward 3", 8.2274, 77.5069, 4, 8, "Good", 650, 1.2, 0.45),
        ("KK-THV-08", "South Link Concrete Road (0.8 km)", "Road", "Ward 4", 8.2249, 77.5059, 8, 25, "Needs Repair", 890, 5.0, 0.88),
        ("KK-THV-09", "Anganwadi Centre #1", "Anganwadi", "Ward 1", 8.2309, 77.5034, 5, 6, "Good", 150, 1.0, 0.40),
        ("KK-THV-10", "West Habitation OHT (30,000L)", "OHT (Water)", "Ward 4", 8.2258, 77.5029, 14, 30, "Needs Repair", 1120, 4.2, 0.75),
    ]
    cols = [
        "asset_id", "name", "type", "ward", "lat", "lon",
        "age_yrs", "months_since_maint", "condition",
        "pop_served", "est_repair_lakh", "coastal_rain_factor"
    ]
    return pd.DataFrame(data, columns=cols)