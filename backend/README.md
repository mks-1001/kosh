# Kosh Backend

The backend for Kosh is built using **FastAPI** and **SQLite** with an integrated Agentic AI loop powered by **Google Gemini**.

## Prerequisites
- Python 3.12+
- `uv` (the ultrafast Python package installer and resolver). Install it via `curl -LsSf https://astral.sh/uv/install.sh | sh` if you don't have it.

## Setup Instructions

1. **Navigate to the backend directory**
   ```bash
   cd kosh/backend
   ```

2. **Activate the Environment**
   The project uses a virtual environment managed by `uv`. Activate it to use the installed packages:
   ```bash
   source .venv/bin/activate
   ```

3. **Environment Variables**
   Ensure you have a `.env` file in the root of the `backend` directory:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   DATABASE_URL=sqlite:///./kosh.db
   ```

## Running the Server

To start the FastAPI development server, run:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
The server will be available at `http://localhost:8000`.

## Architecture Overview
- **Agent Loop (`agent.py`)**: A dynamic AI agent loop utilizing a Tool Registry decorator (`@tool`). It intelligently calls mock tools for extracting YouTube and Instagram data and summarizes them.
- **API (`main.py`)**: Exposes REST endpoints for CRUD operations on saved links, agent logs, and mock Google Drive sync endpoints.
- **Database (`models.py`, `database.py`)**: Uses SQLAlchemy and SQLite. The `Link` model uses a JSON column for flexible schema storage (e.g., `comments_summary`).

## API Documentation
Once the server is running, navigate to `http://localhost:8000/docs` to view the interactive Swagger UI API documentation.
