"""KnowFlow AI - web API.  Run with:  uvicorn api:app --reload"""
import os
import tempfile

from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

import rag

MAX_BYTES = 20 * 1024 * 1024
app = FastAPI(title="KnowFlow AI")


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=1000)


@app.get("/api/documents")
def documents():
    return rag.list_documents()


@app.post("/api/upload")
def upload(file: UploadFile = File(...)):
    name = os.path.basename((file.filename or "").replace("\\", "/"))
    if not name.lower().endswith(".pdf"):
        raise HTTPException(400, "Please upload a PDF file.")
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "The file is larger than 20 MB.")
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, name)
        with open(path, "wb") as out:
            out.write(data)
        try:
            chunks = rag.ingest(path)
        except rag.RagError as e:
            raise HTTPException(400, str(e))
        except Exception as e:
            raise HTTPException(400, f"Could not process this PDF: {e}")
    return {"name": name, "chunks": chunks}


@app.post("/api/ask")
def ask(body: Question):
    try:
        return rag.ask(body.question)
    except rag.RagError as e:
        raise HTTPException(400, str(e))


@app.delete("/api/documents/{name}")
def delete(name: str):
    if not rag.delete_document(name):
        raise HTTPException(404, "Document not found.")
    return {"deleted": name}
