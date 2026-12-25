import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

FEATURE_COLUMNS = [
    "Category",
    "Subcategory",
    "Price",
    "Brand",
    "Average_Rating_of_Similar_Products",
    "Product_Rating",
    "Customer_Review_Sentiment_Score",
    "Holiday",
    "Season",
    "Geographical_Location"
]

CATEGORICAL_COLUMNS = [
    "Category", "Subcategory", "Brand", "Holiday",
    "Season", "Geographical_Location"
]

NUMERICAL_COLUMNS = [
    "Price",
    "Average_Rating_of_Similar_Products",
    "Product_Rating",
    "Customer_Review_Sentiment_Score"
]


def build_model(products):
    """Train a Random Forest Regressor and return model plus test metrics."""
    data = pd.DataFrame(products).copy()

    X = data[FEATURE_COLUMNS].copy()
    y = pd.to_numeric(data["Probability_of_Recommendation"], errors="coerce")

    # Keep rows with a known target value.
    valid_rows = y.notna()
    X = X.loc[valid_rows]
    y = y.loc[valid_rows]

    for column in CATEGORICAL_COLUMNS:
        X[column] = X[column].fillna("Unknown").astype(str)

    for column in NUMERICAL_COLUMNS:
        X[column] = pd.to_numeric(X[column], errors="coerce")
        X[column] = X[column].fillna(X[column].median())

    preprocessing = ColumnTransformer(
        transformers=[
            (
                "categorical",
                OneHotEncoder(handle_unknown="ignore"),
                CATEGORICAL_COLUMNS
            ),
            ("numerical", StandardScaler(), NUMERICAL_COLUMNS)
        ]
    )

    pipeline = Pipeline(
        steps=[
            ("preprocessing", preprocessing),
            (
                "model",
                RandomForestRegressor(
                    n_estimators=120,
                    random_state=42,
                    n_jobs=-1
                )
            )
        ]
    )

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42
    )
    pipeline.fit(X_train, y_train)
    predictions = pipeline.predict(X_test)

    mse = mean_squared_error(y_test, predictions)
    metrics = {
        "mae": float(mean_absolute_error(y_test, predictions)),
        "mse": float(mse),
        "rmse": float(np.sqrt(mse)),
        "r2_score": float(r2_score(y_test, predictions))
    }
    return pipeline, metrics


def recommend_for_customer(customer, products, model, category="All Categories", limit=10):
    """Predict product scores, then give a small boost to browsed categories."""
    data = pd.DataFrame(products).copy()

    if category and category != "All Categories":
        data = data[data["Category"] == category].copy()

    if data.empty:
        return []

    X = data[FEATURE_COLUMNS].copy()
    for column in CATEGORICAL_COLUMNS:
        X[column] = X[column].fillna("Unknown").astype(str)
    for column in NUMERICAL_COLUMNS:
        X[column] = pd.to_numeric(X[column], errors="coerce")
        X[column] = X[column].fillna(X[column].median())

    data["Predicted_Score"] = model.predict(X)

    browsing_history = customer.get("Browsing_History", "[]")
    try:
        import ast
        browsing = ast.literal_eval(browsing_history or "[]")
        if not isinstance(browsing, list):
            browsing = []
    except (ValueError, SyntaxError, TypeError):
        browsing = []

    browsing = {str(item).strip().lower() for item in browsing}
    data["Browsing_Match"] = (
        data["Category"].astype(str).str.lower().isin(browsing)
    )
    data["Final_Score"] = (
        data["Predicted_Score"] + data["Browsing_Match"].astype(int) * 0.03
    )

    data = data.sort_values("Final_Score", ascending=False).head(limit)
    data["Predicted_Score"] = data["Predicted_Score"].clip(0, 1)
    return data[
        [
            "Product_ID", "Category", "Subcategory", "Price", "Brand",
            "Product_Rating", "Predicted_Score", "Browsing_Match"
        ]
    ].to_dict(orient="records")
