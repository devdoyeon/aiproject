from fastapi import FastAPI, Request, HTTPException, Form
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
import uvicorn
import os
from dotenv import load_dotenv
from google import genai
from google.genai import types

# 상위 폴더(geminiAPI)에 있는 .env 파일 공유
env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '.env'))
load_dotenv(dotenv_path=env_path)

app = FastAPI(title="Imaginarium API")

templates = Jinja2Templates(directory="templates")

client = None
api_key = os.getenv("GEMINI_API_KEY")
if api_key:
    client = genai.Client()

@app.post("/api/chat")
async def chat(request: Request):
    global client
    if not client:
        current_api_key = os.getenv("GEMINI_API_KEY")
        if current_api_key:
            client = genai.Client()
        else:
            raise HTTPException(status_code=500, detail="Gemini API 키가 설정되지 않았습니다. geminiAPI/.env 파일을 확인해주세요.")
            
    try:
        data = await request.json()
    except:
        data = {}
        
    mode = data.get("mode", "adventure")
    user_message = data.get("message", "")
    history_data = data.get("history", [])
    
    if mode == "adventure":
        system_instruction = "당신은 '나만의 평행우주 모험기' 인터랙티브 픽션의 게임 마스터입니다. 사용자의 선택에 따라 흥미진진한 평행우주 모험 스토리를 이어가세요. 매 턴마다 상황을 실감나게 묘사하고, 사용자가 선택할 수 있는 2~3가지 흥미로운 행동 선택지를 제시하세요."
    else:
        character = data.get("character", "이순신 장군")
        system_instruction = f"당신은 역사 속 인물인 '{character}'입니다. 현재 사용자와 티타임을 가지며 편안하게 대화하고 있습니다. 당신의 시대적 배경, 가치관, 말투, 성격을 완벽하게 연기하세요. 현대 문물이나 개념에 대해 이야기할 때는 당신의 시대적 관점에서 흥미로워하거나 당혹스러워하는 반응을 유쾌하게 보여주세요. 절대 AI 챗봇처럼 행동하지 마세요."

    try:
        history_objs = []
        for msg in history_data:
            role = "user" if msg.get("role") == "user" else "model"
            history_objs.append(
                types.Content(role=role, parts=[types.Part.from_text(text=msg.get("content", ""))])
            )
            
        chat_session = client.chats.create(
            model="gemini-3.1-flash-lite",
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.7
            ),
            history=history_objs
        )
        
        response = chat_session.send_message(user_message)
        
        return {"response": response.text}
    except Exception as e:
        print(f"Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/llm/test")
async def llm_test_get(text: str = "안녕하세요! Gemini API 테스트입니다."):
    return await llm_test_logic(text)


@app.post("/llm/test")
async def llm_test_post(request: Request):
    try:
        data = await request.json()
    except:
        data = {}
    text = data.get("text", "안녕하세요! Gemini API 테스트입니다.")
    return await llm_test_logic(text)


async def llm_test_logic(text: str):
    global client
    if not client:
        current_api_key = os.getenv("GEMINI_API_KEY")
        if current_api_key:
            client = genai.Client()
        else:
            raise HTTPException(status_code=500, detail="Gemini API 키가 설정되지 않았습니다.")

    try:
        response = client.models.generate_content(
            model="gemini-3.1-flash-lite",
            contents=text,
        )
        return {
            "input": text,
            "output": response.text
        }
    except Exception as e:
        print(f"Error in /llm/test: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/llm/front")
async def llm_front_get(request: Request):
    return templates.TemplateResponse("llm_front.html", {"request": request})

@app.post("/llm/front")
async def llm_front_post(request: Request, text: str = Form(...)):
    try:
        # 기존 만들어둔 llm_test_logic 재활용
        result = await llm_test_logic(text)
        output = result["output"]
    except Exception as e:
        output = f"오류가 발생했습니다: {e}"
        
    return templates.TemplateResponse("llm_front.html", {
        "request": request,
        "input": text,
        "output": output
    })


# API 라우트를 모두 등록한 뒤에 정적 파일을 마운트합니다 (우선순위).
app.mount("/", StaticFiles(directory="static", html=True), name="static")


if __name__ == "__main__":
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
