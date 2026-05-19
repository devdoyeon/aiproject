import argparse
import os
from dotenv import load_dotenv
from google import genai

# Load environment variables from .env file
load_dotenv()

def main():
    # Set up argument parser
    parser = argparse.ArgumentParser(description="Call Gemini API and print the result.")
    parser.add_argument(
        "--text",
        type=str,
        default="안녕하세요! Gemini API 테스트입니다. 당신은 누구인가요?",
        help="Input text to send to the Gemini API"
    )
    args = parser.parse_args()

    # Check for API key
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("Error: GEMINI_API_KEY 환경 변수를 찾을 수 없습니다. .env 파일을 확인해주세요.")
        return

    try:
        # Initialize the client. It automatically picks up GEMINI_API_KEY from environment.
        client = genai.Client()
        
        # Call the Gemini API
        response = client.models.generate_content(
            model='gemini-3.1-flash-lite',
            contents=args.text,
        )
        
        # Print results simply
        print("=== 입력 텍스트 ===")
        print(args.text)
        print("\n=== 출력 결과 ===")
        print(response.text)
        
    except Exception as e:
        print(f"API 호출 중 에러가 발생했습니다: {e}")

if __name__ == "__main__":
    main()
