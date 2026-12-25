from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend import database
from backend.ml_model import build_model, recommend_for_customer


@asynccontextmanager
async def lifespan(app: FastAPI):
    database.initialize_database()
    products = database.fetch_products()
    app.state.model, app.state.metrics = build_model(products)
    yield


app = FastAPI(
    title="Customer Product Recommendation API",
    description="Backend API for the Shopwise HTML and JavaScript frontend.",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def home():
    return {
        "message": "Customer Product Recommendation API is running",
        "docs": "/docs"
    }


@app.get("/dashboard")
def dashboard():
    return database.get_dashboard_counts()


@app.get("/customers")
def customers():
    return database.fetch_customers()


@app.get("/customers/{customer_id}")
def customer_details(customer_id: str):
    customer = database.fetch_customer(customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@app.get("/categories")
def categories():
    products = database.fetch_products()
    return sorted({p["Category"] for p in products if p["Category"]})


@app.get("/products")
def products(category: str | None = None):
    return database.fetch_products(category)


@app.get("/metrics")
def model_metrics():
    return app.state.metrics


@app.get("/recommendations/{customer_id}")
def recommendations(
    customer_id: str,
    category: str = Query(default="All Categories"),
    limit: int = Query(default=10, ge=1, le=100)
):
    customer = database.fetch_customer(customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    all_products = database.fetch_products()
    result = recommend_for_customer(
        customer=customer,
        products=all_products,
        model=app.state.model,
        category=category,
        limit=limit
    )
    return {
        "customer_id": customer_id,
        "category": category,
        "recommendations": result
    }
