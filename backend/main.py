
# ...existing code...

# Place this after app = FastAPI(...) and all imports


# ...existing code...

from fastapi import FastAPI, HTTPException, Path, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import openai
from typing import List, Optional
import uuid
import json
import os
import requests

# Load environment variables
load_dotenv()
openai_api_key = os.getenv("OPENAI_API_KEY")
if not openai_api_key:
    raise RuntimeError("OPENAI_API_KEY is not set in environment variables.")

openai_client = openai.OpenAI(api_key=openai_api_key)

app = FastAPI(title="StudyBuddy Backend", version="0.1.0")

# ...existing code...

@app.get("/api/study-session/status/by-project/{projectId}")
def study_session_status_by_project(projectId: str):
    supabase_url = f"{SUPABASE_URL}/rest/v1/study_sessions"
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
    }
    # Check for all required session types for this project
    params = {
        "project_id": f"eq.{projectId}",
        "select": "type"
    }
    resp = requests.get(supabase_url, headers=headers, params=params)
    print(f"[DEBUG] Supabase status by project GET: {resp.status_code}, {resp.text}")
    if resp.status_code != 200:
        return {"ready": False, "error": "Failed to fetch sessions for project."}
    data = resp.json()
    if not data:
        # No sessions found for this project yet
        return {"ready": False, "found": []}
    types = [s["type"] for s in data]
    required = {"main", "quiz", "flashcards", "summarize"}
    ready = required.issubset(set(types))
    return {"ready": ready, "found": list(types)}
from fastapi import FastAPI, HTTPException, Path, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import openai
from typing import List, Optional
import uuid
import json
import os
import requests

# Load environment variables
load_dotenv()
openai_api_key = os.getenv("OPENAI_API_KEY")
if not openai_api_key:
    raise RuntimeError("OPENAI_API_KEY is not set in environment variables.")

openai_client = openai.OpenAI(api_key=openai_api_key)

app = FastAPI(title="StudyBuddy Backend", version="0.1.0")

origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://192.168.0.2:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- HARDCODED SUPABASE CREDENTIALS FOR TESTING ---
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")
if not SUPABASE_URL:
    raise RuntimeError("SUPABASE_URL is not set in environment variables.")
if not SUPABASE_SERVICE_KEY:
    raise RuntimeError("SUPABASE_SERVICE_KEY is not set in environment variables.")
# ---------------------------------------------------

# In-memory store for study sessions (for demo only)
study_sessions = {}

# Request models
class StudySessionRequest(BaseModel):
    projectId: str
    files: List[str]
    text: str

class ChatRequest(BaseModel):
    prompt: str
    history: list[str] = []

class ChatResponse(BaseModel):
    response: str

class AIStudyRequest(BaseModel):
    projectId: str
    files: List[str]
    option: str
    customPrompt: Optional[str] = None

# Endpoints
@app.post("/api/study-session")
async def create_study_session(request: StudySessionRequest = Body(...)):
    import io
    import re
    import time
    from docx import Document
    from PyPDF2 import PdfReader
    print(f"[DEBUG] Incoming study session request: {request}")
    session_id = str(uuid.uuid4())
    supabase_url = f"{SUPABASE_URL}/rest/v1/study_sessions"
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }
    try:
        file_texts = []
        for file_path in request.files:
            api_url = f"{SUPABASE_URL}/storage/v1/object/sign/project-files/{file_path}"
            headers2 = {"apikey": SUPABASE_SERVICE_KEY, "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}"}
            resp2 = requests.post(api_url, headers=headers2, json={"expiresIn": 600})
            if resp2.status_code != 200:
                continue
            signed_url = resp2.json().get("signedURL")
            if not signed_url:
                continue
            file_url = f"{SUPABASE_URL}/storage/v1{signed_url}"
            file_resp = requests.get(file_url)
            if file_resp.status_code != 200:
                continue
            ext = file_path.lower().split('.')[-1]
            text = ""
            try:
                if ext == "txt":
                    text = file_resp.text.replace('\x00', '')
                elif ext == "docx":
                    doc_stream = io.BytesIO(file_resp.content)
                    doc = Document(doc_stream)
                    text = "\n".join([para.text for para in doc.paragraphs]).replace('\x00', '')
                elif ext == "pdf":
                    pdf_stream = io.BytesIO(file_resp.content)
                    reader = PdfReader(pdf_stream)
                    text = "\n".join([page.extract_text() or "" for page in reader.pages]).replace('\x00', '')
                else:
                    text = f"[File {file_path} is not a supported type for extraction.]"
            except Exception as e:
                text = f"[Error extracting text from {file_path}: {str(e)}]"
            file_texts.append(text)
        max_chunk = 3500
        full_text = "\n\n".join(file_texts)
        clean_text = re.sub(r'[\x00-\x1F]+', ' ', full_text).strip()
        text_chunks = [clean_text[i:i+max_chunk] for i in range(0, len(clean_text), max_chunk)]
        main_session = {
            "id": session_id,
            "project_id": request.projectId,
            "type": "main",
            "title": "Study Session",
            "files": request.files,
            "text": clean_text,
        }
        post_resp = requests.post(supabase_url, headers=headers, json=main_session)
        print(f"[DEBUG] Supabase main session POST status: {post_resp.status_code}, response: {post_resp.text}")
        if post_resp.status_code not in (200, 201):
            print(f"[ERROR] Failed to save main study session: {post_resp.text}")
            return {"sessionId": None, "error": "Failed to save main study session."}
        modes = [
            ("flashcards", "Create flashcards from the following text:\n\n"),
            ("summarize", "Summarize the following text. Highlight the most important facts, concepts, or key points by wrapping them in double asterisks (e.g., **this is important**). Return the summary in markdown format.\n\n"),
            ("quiz", "Create a quiz based on the following text. IMPORTANT: Only generate multiple-choice questions. Each question must have exactly four options. Return the quiz as a JSON array of objects, where each object has the following format: { 'question': string, 'choices': [string, string, string, string], 'answer': integer (0-3, index of correct choice) }. Do not include any explanation, answer key, or extra text. Only return the JSON array.\n\n")
        ]
        for mode, prompt in modes:
            try:
                results = []
                for chunk in text_chunks:
                    full_prompt = prompt + chunk
                    response = openai_client.chat.completions.create(
                        model="gpt-4o",
                        messages=[
                            {"role": "system", "content": "You are a helpful study assistant."},
                            {"role": "user", "content": full_prompt}
                        ],
                        max_tokens=1024,
                        temperature=0.7,
                    )
                    ai_output = response.choices[0].message.content
                    results.append(ai_output)
                merged_result = "\n\n".join(results)
            except Exception as e:
                print(f"[ERROR] OpenAI error for {mode}: {str(e)}")
                merged_result = f"[Error generating {mode}: {str(e)}]"
            child_id = str(uuid.uuid4())
            # For quiz mode, parse and store as JSON array
            if mode == "quiz":
                try:
                    # Remove any extra text before/after JSON
                    json_start = merged_result.find("[")
                    json_end = merged_result.rfind("]") + 1
                    quiz_json_str = merged_result[json_start:json_end]
                    quiz_data = json.loads(quiz_json_str)
                except Exception as e:
                    print(f"[ERROR] Failed to parse quiz JSON: {str(e)}")
                    quiz_data = merged_result
                child_session = {
                    "id": child_id,
                    "project_id": request.projectId,
                    "type": mode,
                    "title": f"{mode.title()} Session",
                    "files": request.files,
                    "parent_id": session_id,
                    "result": {"quiz": quiz_data},
                }
            else:
                child_session = {
                    "id": child_id,
                    "project_id": request.projectId,
                    "type": mode,
                    "title": f"{mode.title()} Session",
                    "files": request.files,
                    "parent_id": session_id,
                    "result": {"text": merged_result},
                }
            post_resp = requests.post(supabase_url, headers=headers, json=child_session)
            print(f"[DEBUG] Supabase child session POST for {mode}: status {post_resp.status_code}, response: {post_resp.text}")
            if post_resp.status_code not in (200, 201):
                print(f"[ERROR] Failed to save {mode} session: {post_resp.text}")
        time.sleep(2)
        print(f"[DEBUG] Study session and all modes created for project {request.projectId}")
        print(f"[DEBUG] Returning sessionId: {session_id}")
        response = {"sessionId": session_id, "status": "complete"}
        print(f"[DEBUG] Response to frontend: {response}")
        return response
    except Exception as e:
        print(f"[ERROR] Exception in create_study_session: {str(e)}")
        import traceback
        traceback.print_exc()
        response = {"sessionId": None, "error": str(e)}
        print(f"[DEBUG] Error response to frontend: {response}")
        return response

    # ...existing code...

@app.get("/api/study-session/{type}/{session_id}")
async def get_study_session(
    type: str = Path(...),
    session_id: str = Path(...)
):
    # Try in-memory first (optional)
    session = study_sessions.get(session_id)
    if session and session["type"] == type:
        return session

    # Fetch from Supabase
    supabase_url = f"{SUPABASE_URL}/rest/v1/study_sessions"
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
    }
    params = {
        "id": f"eq.{session_id}",
        "type": f"eq.{type}",
        "select": "*"
    }
    resp = requests.get(supabase_url, headers=headers, params=params)
    print("Supabase fetch response:", resp.status_code, resp.text)
    if resp.status_code != 200:
        raise HTTPException(status_code=500, detail="Failed to fetch session from Supabase")
    data = resp.json()
    if not data:
        raise HTTPException(status_code=404, detail="Session not found")
    return data[0]

@app.get("/api/study-session/quiz")
async def get_quiz_by_project_id(projectId: str = Query(...)):
    supabase_url = f"{SUPABASE_URL}/rest/v1/study_sessions"
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
    }
    params = {
        "project_id": f"eq.{projectId}",
        "type": "eq.quiz",
        "select": "*"
    }
    resp = requests.get(supabase_url, headers=headers, params=params)
    print("Supabase GET status:", resp.status_code)
    print("Supabase GET text:", resp.text)
    if resp.status_code != 200:
        raise HTTPException(status_code=500, detail=f"Failed to fetch from Supabase: {resp.text}")

    data = resp.json()
    if not data:
        raise HTTPException(status_code=404, detail="No quiz found for this project")
    return data[0]

@app.get("/api/study-session/summarize")
async def get_summarize_by_project_id(projectId: str = Query(...)):
    supabase_url = f"{SUPABASE_URL}/rest/v1/study_sessions"
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
    }
    params = {
        "project_id": f"eq.{projectId}",
        "type": "eq.summarize",
        "select": "*"
    }
    resp = requests.get(supabase_url, headers=headers, params=params)
    print("Supabase GET status:", resp.status_code)
    print("Supabase GET text:", resp.text)
    if resp.status_code != 200:
        raise HTTPException(status_code=500, detail=f"Failed to fetch from Supabase: {resp.text}")

    data = resp.json()
    if not data:
        raise HTTPException(status_code=404, detail="No summarize session found for this project")
    return data[0]

@app.get("/api/study-session/status/{session_id}")
def study_session_status(session_id: str):
    supabase_url = f"{SUPABASE_URL}/rest/v1/study_sessions"
    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
    }
    # Check for child sessions (quiz, flashcards, summarize)
    params = {
        "parent_id": f"eq.{session_id}",
        "select": "type"
    }
    resp = requests.get(supabase_url, headers=headers, params=params)
    if resp.status_code != 200:
        return {"ready": False, "error": "Failed to fetch child sessions."}
    types = [s["type"] for s in resp.json()]
    required = {"quiz", "flashcards", "summarize"}
    ready = required.issubset(set(types))
    return {"ready": ready, "found": list(types)}