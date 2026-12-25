CUSTOMER BEHAVIOUR & PRODUCT RECOMMENDATION SYSTEM
=================================================

PROJECT STRUCTURE
-----------------
customer_recommendation_fullstack/
    frontend/
        index.html                      Browser page
        styles.css                      Responsive frontend styles
        app.js                          Frontend screens and API integration
    backend/
        backend.py                      FastAPI application
        database.py                     SQLite database creation and queries
        ml_model.py                     Random Forest training and recommendation logic
        __init__.py                     Backend package marker
    customer_data_collection.csv        Supplied customer dataset
    product_recommendation_data.csv     Supplied product dataset
    requirements.txt                    Required Python packages
    recommendation.db                   Created automatically on first backend run

REQUIREMENTS
------------
- Python 3.10 or later recommended
- VS Code
- Internet is not required after installing packages

HOW TO RUN IN VS CODE
---------------------
1. Extract the ZIP file.
2. Open the extracted project folder in VS Code.
3. Open Terminal > New Terminal.
4. (Optional but recommended) Create a virtual environment:

   python -m venv venv

   Windows PowerShell:
   .\venv\Scripts\Activate.ps1

5. Install packages:

   pip install -r requirements.txt

6. Start the backend in Terminal 1:

   python -m uvicorn backend.backend:app --reload

   The API runs at:
   http://127.0.0.1:8000

   Interactive API documentation:
   http://127.0.0.1:8000/docs

7. Keep Terminal 1 running. Open a SECOND terminal in VS Code.
8. Start the static HTML frontend in Terminal 2:

   python -m http.server 8501 --directory frontend

9. Open the frontend in your browser:
   http://127.0.0.1:8501

IMPORTANT
---------
- Start the backend before opening the frontend.
- Keep both terminals running while using the application.
- The frontend is plain HTML, CSS, and JavaScript; it does not require Streamlit or a frontend package installation.
- The browser frontend calls the FastAPI backend at http://127.0.0.1:8000.
- The SQLite database is created and populated automatically from the two CSV files
  when the backend starts.
- On every backend startup, the two tables are refreshed from the CSV files.
- Run both commands from the project root folder (the folder containing this README).
- Do not remove or rename the CSV files unless you also update backend/database.py.

MODEL NOTE
----------
The supplied product dataset contains Probability_of_Recommendation.
The Random Forest Regressor learns to predict that existing column.
The customer browsing categories are used as a small additional ranking signal.
This is a baseline recommendation demonstration, not proof of real-world
personalization quality. Evaluate it on real user feedback before deployment.

API ENDPOINTS
-------------
GET /                  API health message
GET /dashboard         Dataset counts
GET /customers         All customers
GET /customers/{id}    One customer
GET /categories        Product categories
GET /products          All products
GET /products?category=Fashion
GET /metrics           Model evaluation metrics
GET /recommendations/{customer_id}?category=All%20Categories&limit=10
