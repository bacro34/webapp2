import os
import requests
from fastapi import FastAPI, HTTPException, Path, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import openai
from typing import List, Optional
import uuid
import json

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

# In-memory store for study sessions (for demo only)
study_sessions = {}

# --- HARDCODED SUPABASE CREDENTIALS FOR TESTING ---
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")
if not SUPABASE_URL:
    raise RuntimeError("SUPABASE_URL is not set in environment variables.")
if not SUPABASE_SERVICE_KEY:
    raise RuntimeError("SUPABASE_SERVICE_KEY is not set in environment variables.")
# ---------------------------------------------------

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.post("/api/qna", response_model=ChatResponse)
async def qna(request: ChatRequest):
    try:
        messages = [{"role": "user", "content": msg} for msg in request.history]
        messages.append({"role": "user", "content": request.prompt})

        completion = openai_client.chat.completions.create(
            model="gpt-4o",
            messages=messages,
            max_tokens=512,
            temperature=0.7,
        )
        result = completion.choices[0].message.content.strip()
        return {"response": result}
    except Exception as e:
        print("❌ OpenAI Error:", e)
        raise HTTPException(status_code=500, detail=f"OpenAI error: {e}")

@app.post("/api/ai-study")
async def ai_study(request: AIStudyRequest):
    try:
        # Always use lowercase for type
        quiz_type = request.option.lower()
        supabase_url = f"{SUPABASE_URL}/rest/v1/study_sessions"
        headers = {
            "apikey": SUPABASE_SERVICE_KEY,
            "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
            "Content-Type": "application/json",
            "Prefer": "return=representation"
        }
        params = {
            "project_id": f"eq.{request.projectId}",
            "type": f"eq.{quiz_type}",
            "select": "*"
        }
        resp = requests.get(supabase_url, headers=headers, params=params)
        if resp.status_code == 200:
            existing_sessions = resp.json()
            if existing_sessions:
                # Found an existing quiz, return its sessionId
                return {"sessionId": existing_sessions[0]["id"]}

        # 2. If not found, call OpenAI to create the quiz as usual
        bucket = "project-files"

        if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
            raise HTTPException(status_code=500, detail="Supabase credentials not set.")

        file_texts = []
        for file_path in request.files:
            api_url = f"{SUPABASE_URL}/storage/v1/object/sign/{bucket}/{file_path}"
            headers2 = {"apikey": SUPABASE_SERVICE_KEY, "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}"}
            resp2 = requests.post(api_url, headers=headers2, json={"expiresIn": 600})
            if resp2.status_code != 200:
                raise HTTPException(status_code=500, detail=f"Failed to get signed URL for {file_path}")
            signed_url = resp2.json().get("signedURL")
            if not signed_url:
                raise HTTPException(status_code=500, detail=f"No signed URL for {file_path}")

            file_url = f"{SUPABASE_URL}/storage/v1{signed_url}"
            file_resp = requests.get(file_url)
            if file_resp.status_code != 200:
                raise HTTPException(status_code=500, detail=f"Failed to download {file_path}")

            if file_path.lower().endswith(".txt"):
                text = file_resp.text
            else:
                text = f"[File {file_path} is not a supported type for extraction in this demo.]"
            file_texts.append(text)

        if quiz_type == "flashcards":
            prompt = "Create flashcards from the following text:\n\n"
        elif quiz_type == "summarize":
            prompt = (
                "Summarize the following text. "
                "Highlight the most important facts, concepts, or key points by wrapping them in double asterisks (e.g., **this is important**). "
                "Return the summary in markdown format.\n\n"
            )
        elif quiz_type == "quiz":
            prompt = (
                "Create a quiz based on the following text.\n"
                "IMPORTANT: Only generate multiple-choice questions. "
                "Each question must have exactly four options, labeled A), B), C), and D). "
                "After all questions, provide an answer key in this format:\n\n"
                "**Answers:**\n"
                "1. B) Correct answer text\n"
                "2. D) Correct answer text\n"
                "3. A) Correct answer text\n"
                "...\n\n"
                "Do not use open-ended questions or any other format. Always follow this structure:\n\n"
                "1. Question text\n"
                "   - A) Option A\n"
                "   - B) Option B\n"
                "   - C) Option C\n"
                "   - D) Option D\n\n"
                "Repeat for each question. Then provide the answer key as shown above.\n\n"
            )
        elif quiz_type == "other" and request.customPrompt:
            prompt = request.customPrompt + "\n\n"
        else:
            prompt = "Analyze the following text:\n\n"

        prompt += "\n\n".join(file_texts)

        try:
            response = openai_client.chat.completions.create(
                model="gpt-4o",
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are a helpful study assistant. "
                            "When asked to create a quiz, you must ONLY use the following format: "
                            "Each question must be multiple-choice with four options labeled A), B), C), D). "
                            "After all questions, provide an answer key in this format:\n"
                            "**Answers:**\n"
                            "1. B) Correct answer text\n"
                            "2. D) Correct answer text\n"
                            "3. A) Correct answer text\n"
                            "...\n"
                            "Never use open-ended questions or any other format."
                        ),
                    },
                    {"role": "user", "content": prompt}
                ],
                max_tokens=1024,
                temperature=0.7,
            )
            ai_output = response.choices[0].message.content
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"OpenAI error: {str(e)}")

        session_id = str(uuid.uuid4())
        study_sessions[session_id] = {
            "type": quiz_type,
            "result": ai_output,
            "title": f"{quiz_type.title()} Session"
        }

        session_data = {
            "id": session_id,
            "project_id": request.projectId,
            "type": quiz_type,
            "title": f"{quiz_type.title()} Session",
        }
        if quiz_type == "summarize":
            session_data["summary"] = ai_output.strip()
            session_data["result"] = {"text": ai_output.strip()}
        else:
            try:
                result_json = json.loads(ai_output)
            except Exception:
                result_json = {"text": ai_output}
            session_data["result"] = result_json

        post_resp = requests.post(
            supabase_url,
            headers=headers,
            json=session_data
        )
        if post_resp.status_code not in (200, 201):
            raise HTTPException(status_code=400, detail="Failed to save quiz to Supabase.")

        # --- Generate and save all study modes ---
        modes = ["quiz", "summarize", "flashcards"]
        mode_prompts = {
            "quiz": (
                "Create a quiz based on the following text.\n"
                "IMPORTANT: Only generate multiple-choice questions. "
                "Each question must have exactly four options, labeled A), B), C), and D). "
                "After all questions, provide an answer key in this format:\n\n"
                "**Answers:**\n"
                "1. B) Correct answer text\n"
                "2. D) Correct answer text\n"
                "3. A) Correct answer text\n"
                "...\n\n"
                "Do not use open-ended questions or any other format. Always follow this structure:\n\n"
                "1. Question text\n"
                "   - A) Option A\n"
                "   - B) Option B\n"
                "   - C) Option C\n"
                "   - D) Option D\n\n"
                "Repeat for each question. Then provide the answer key as shown above.\n\n"
            ),
            "summarize": "Summarize the following text:\n\n",
            "flashcards": "Create flashcards from the following text:\n\n"
        }
        session_ids = {}
        for mode in modes:
            # Check if session already exists
            params = {
                "project_id": f"eq.{request.projectId}",
                "type": f"eq.{mode}",
                "select": "*"
            }
            resp = requests.get(supabase_url, headers=headers, params=params)
            if resp.status_code == 200 and resp.json():
                session_ids[mode] = resp.json()[0]["id"]
                continue
            # Compose prompt
            prompt = mode_prompts[mode] + "\n\n".join(file_texts)
            try:
                response = openai_client.chat.completions.create(
                    model="gpt-4o",
                    messages=[
                        {
                            "role": "system",
                            "content": (
                                "You are a helpful study assistant. "
                                "When asked to create a quiz, you must ONLY use the following format: "
                                "Each question must be multiple-choice with four options labeled A), B), C), D). "
                                "After all questions, provide an answer key in this format:\n"
                                "**Answers:**\n"
                                "1. B) Correct answer text\n"
                                "2. D) Correct answer text\n"
                                "3. A) Correct answer text\n"
                                "...\n"
                                "Never use open-ended questions or any other format."
                            ),
                        },
                        {"role": "user", "content": prompt}
                    ],
                    max_tokens=1024,
                    temperature=0.7,
                )
                ai_output = response.choices[0].message.content
            except Exception as e:
                if mode == quiz_type:
                    raise HTTPException(status_code=500, detail=f"OpenAI error: {str(e)}")
                else:
                    continue  # skip this mode if it fails
            session_id = str(uuid.uuid4())
            session_data = {
                "id": session_id,
                "project_id": request.projectId,
                "type": mode,
                "title": f"{mode.title()} Session",
            }
            if mode == "summarize":
                session_data["summary"] = ai_output.strip()
                session_data["result"] = {"text": ai_output.strip()}
            elif mode == "flashcards":
                try:
                    result_json = json.loads(ai_output)
                except Exception:
                    result_json = {"text": ai_output}
                session_data["result"] = result_json
            else:  # quiz
                try:
                    result_json = json.loads(ai_output)
                except Exception:
                    result_json = {"text": ai_output}
                session_data["result"] = result_json
            post_resp = requests.post(
                supabase_url,
                headers=headers,
                json=session_data
            )
            if post_resp.status_code in (200, 201):
                session_ids[mode] = session_id
            elif mode == quiz_type:
                raise HTTPException(status_code=400, detail=f"Failed to save {mode} to Supabase.")
        # If user requested 'other', handle it as before
        if quiz_type == "other" and request.customPrompt:
            prompt = request.customPrompt + "\n\n" + "\n\n".join(file_texts)
            try:
                response = openai_client.chat.completions.create(
                    model="gpt-4o",
                    messages=[
                        {"role": "system", "content": "You are a helpful study assistant."},
                        {"role": "user", "content": prompt}
                    ],
                    max_tokens=1024,
                    temperature=0.7,
                )
                ai_output = response.choices[0].message.content
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"OpenAI error: {str(e)}")
            session_id = str(uuid.uuid4())
            session_data = {
                "id": session_id,
                "project_id": request.projectId,
                "type": "other",
                "title": "Custom Prompt Session",
                "result": {"text": ai_output.strip()}
            }
            post_resp = requests.post(
                supabase_url,
                headers=headers,
                json=session_data
            )
            if post_resp.status_code in (200, 201):
                session_ids["other"] = session_id
            else:
                raise HTTPException(status_code=400, detail="Failed to save custom prompt to Supabase.")
        # Return the sessionId for the requested mode
        return {"sessionId": session_ids.get(quiz_type)}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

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