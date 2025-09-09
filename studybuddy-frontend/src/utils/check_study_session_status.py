import requests
import sys

SUPABASE_URL = "https://vgmxuhmfyaefcwhlnfmx.supabase.co"
SUPABASE_API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnbXh1aG1meWFlZmN3aGxuZm14Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk1MjIyOTcsImV4cCI6MjA2NTA5ODI5N30.MMLZjDwkbFadj25SAk0idd7-lXLAbNIdn1HEDmUNrjg"

MODES = ["flashcards", "quiz", "summarize"]

def check_study_session_status(project_id):
    url = f"{SUPABASE_URL}/rest/v1/study_sessions?project_id=eq.{project_id}"
    headers = {
        "apikey": SUPABASE_API_KEY,
        "Authorization": f"Bearer {SUPABASE_API_KEY}",
    }
    resp = requests.get(url, headers=headers)
    if not resp.ok:
        print("Error:", resp.status_code, resp.text)
        return None
    data = resp.json()
    child_sessions = [s for s in data if s.get("type") in MODES]
    print("Child sessions:", child_sessions)
    return child_sessions

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python check_study_session_status.py <project_id>")
        sys.exit(1)
    check_study_session_status(sys.argv[1])
