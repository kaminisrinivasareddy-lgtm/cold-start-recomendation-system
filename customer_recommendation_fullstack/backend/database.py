import ast
import os
import sqlite3
from pathlib import Path

import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = PROJECT_DIR / "recommendation.db"
CUSTOMER_CSV = PROJECT_DIR / "customer_data_collection.csv"
PRODUCT_CSV = PROJECT_DIR / "product_recommendation_data.csv"


def get_connection():
    """Create and return a SQLite database connection."""
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def clean_dataframe(data):
    """Remove empty Excel-export columns and convert missing values to None."""
    data = data.dropna(axis=1, how="all")
    data = data.where(pd.notna(data), None)
    return data


def initialize_database():
    """Create database tables and import the supplied CSV files once."""
    if not CUSTOMER_CSV.exists() or not PRODUCT_CSV.exists():
        raise FileNotFoundError(
            "Both CSV files must be in the project root folder."
        )

    customers = clean_dataframe(pd.read_csv(CUSTOMER_CSV))
    products = clean_dataframe(pd.read_csv(PRODUCT_CSV))

    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS customers (
                Customer_ID TEXT PRIMARY KEY,
                Age INTEGER,
                Gender TEXT,
                Location TEXT,
                Browsing_History TEXT,
                Purchase_History TEXT,
                Customer_Segment TEXT,
                Avg_Order_Value REAL,
                Holiday TEXT,
                Season TEXT
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS products (
                Product_ID TEXT PRIMARY KEY,
                Category TEXT,
                Subcategory TEXT,
                Price REAL,
                Brand TEXT,
                Average_Rating_of_Similar_Products REAL,
                Product_Rating REAL,
                Customer_Review_Sentiment_Score REAL,
                Holiday TEXT,
                Season TEXT,
                Geographical_Location TEXT,
                Similar_Product_List TEXT,
                Probability_of_Recommendation REAL
            )
        """)

        # Replace imported records so updated CSV files can be loaded again.
        connection.execute("DELETE FROM customers")
        connection.execute("DELETE FROM products")

        customer_columns = [
            "Customer_ID", "Age", "Gender", "Location", "Browsing_History",
            "Purchase_History", "Customer_Segment", "Avg_Order_Value",
            "Holiday", "Season"
        ]
        product_columns = [
            "Product_ID", "Category", "Subcategory", "Price", "Brand",
            "Average_Rating_of_Similar_Products", "Product_Rating",
            "Customer_Review_Sentiment_Score", "Holiday", "Season",
            "Geographical_Location", "Similar_Product_List",
            "Probability_of_Recommendation"
        ]

        customers = customers[customer_columns]
        products = products[product_columns]

        customer_rows = [
            tuple(None if pd.isna(value) else value for value in row)
            for row in customers.itertuples(index=False, name=None)
        ]
        product_rows = [
            tuple(None if pd.isna(value) else value for value in row)
            for row in products.itertuples(index=False, name=None)
        ]

        connection.executemany(
            "INSERT INTO customers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            customer_rows
        )
        connection.executemany(
            "INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            product_rows
        )
        connection.commit()


def fetch_customers():
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM customers ORDER BY Customer_ID"
        ).fetchall()
    return [dict(row) for row in rows]


def fetch_customer(customer_id):
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM customers WHERE Customer_ID = ?",
            (customer_id,)
        ).fetchone()
    return dict(row) if row else None


def fetch_products(category=None):
    with get_connection() as connection:
        if category and category != "All Categories":
            rows = connection.execute(
                "SELECT * FROM products WHERE Category = ? ORDER BY Product_ID",
                (category,)
            ).fetchall()
        else:
            rows = connection.execute(
                "SELECT * FROM products ORDER BY Product_ID"
            ).fetchall()
    return [dict(row) for row in rows]


def get_dashboard_counts():
    with get_connection() as connection:
        customers = connection.execute(
            "SELECT COUNT(*) FROM customers"
        ).fetchone()[0]
        products = connection.execute(
            "SELECT COUNT(*) FROM products"
        ).fetchone()[0]
        categories = connection.execute(
            "SELECT COUNT(DISTINCT Category) FROM products"
        ).fetchone()[0]
    return {
        "total_customers": customers,
        "total_products": products,
        "total_categories": categories
    }


def parse_history(value):
    try:
        parsed = ast.literal_eval(value or "[]")
        return parsed if isinstance(parsed, list) else []
    except (ValueError, SyntaxError, TypeError):
        return []
