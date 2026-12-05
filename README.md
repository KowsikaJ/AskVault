# KnowFlow AI - Phase 2 (web UI)

Needs: Python 3.12, Node.js (LTS), Ollama with llama3.2.

## Terminal 1 - backend
    cd backend
    py -3.12 -m venv .venv
    .venv\Scripts\activate
    pip install -r requirements.txt
    uvicorn api:app --reload

## Terminal 2 - frontend
    cd frontend
    npm install
    npm run dev

Open http://localhost:5173, upload sample_handbook.pdf and ask a question.
This is for local use only: there is no login yet.
