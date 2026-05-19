from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
import requests
import os

app = FastAPI()

# templates 폴더 경로 설정
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
templates = Jinja2Templates(directory=os.path.join(BASE_DIR, "templates"))

class OllamaRequest(BaseModel):
    # 기존 llm_test.py와 동일한 기본 프롬프트 적용
    text: str = "안녕하세요! Gemini API 테스트입니다. 당신은 누구인가요?"
    model: str = "qwen3.5:0.8b" # 로컬에 설치된 Ollama 모델명으로 필요시 변경

@app.post("/lim/ollama")
async def call_ollama(req: OllamaRequest):
    """
    Ollama API (http://localhost:11434) 를 호출하는 엔드포인트
    기존 llm_test.py와 동일한 결과 포맷을 반환합니다.
    """
    url = "http://localhost:11434/api/generate"
    payload = {
        "model": req.model,
        "prompt": req.text,
        "stream": False
    }
    
    try:
        response = requests.post(url, json=payload)
        response.raise_for_status()
        result_data = response.json()
        generated_text = result_data.get("response", "")
        
        # llm_test.py와 동일한 형태의 출력 문자열 생성
        formatted_result = (
            "=== 입력 텍스트 ===\n"
            f"{req.text}\n"
            "\n=== 출력 결과 ===\n"
            f"{generated_text}"
        )
        
        return {
            "success": True,
            "text": req.text,
            "response": generated_text,
            "formatted_result": formatted_result
        }
        
    except requests.exceptions.RequestException as e:
        return JSONResponse(status_code=500, content={"success": False, "error": f"Ollama 서버 연결 실패: {str(e)}"})
    except Exception as e:
        return JSONResponse(status_code=500, content={"success": False, "error": str(e)})

@app.get("/ollama/front", response_class=HTMLResponse)
async def ollama_front(request: Request):
    """
    Ollama API를 호출하여 테스트해볼 수 있는 프론트엔드 웹페이지
    """
    return templates.TemplateResponse(request=request, name="front.html")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
