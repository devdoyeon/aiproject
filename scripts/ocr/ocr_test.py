import argparse
import sys
import csv
import numpy as np
from pathlib import Path

try:
    import easyocr
    import cv2
except ImportError:
    print("필요한 패키지가 설치되지 않았습니다. 다음 명령어를 실행해주세요:")
    print("pip install -r requirements_ocr.txt")
    sys.exit(1)

def preprocess_image(image_path: str):
    """
    이미지의 배경과 글자를 더 선명하게 분리하기 위한 OpenCV 전처리 함수
    """
    # 한글 경로를 지원하기 위해 numpy 배열로 읽어 디코딩합니다.
    img_array = np.fromfile(image_path, np.uint8)
    img = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
    
    if img is None:
        # 이미지 로드 실패 시 원본 경로를 반환하여 EasyOCR의 기본 이미지 로드에 맡김
        return image_path
        
    # 1. 흑백(그레이스케일) 변환
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # 2. 대비 제한 적응형 히스토그램 평활화 (CLAHE) 적용
    # 이미지의 국소적인 영역별로 대비를 뚜렷하게 하여 빛 반사나 그림자 문제를 완화합니다.
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
    contrast_enhanced = clahe.apply(gray)
    
    # 3. 양방향 필터 (Bilateral Filter) 노이즈 제거
    # 글자의 경계선(엣지)은 유지하면서 배경의 자잘한 잡음(노이즈)만 블러 처리합니다.
    denoised = cv2.bilateralFilter(contrast_enhanced, 9, 75, 75)
    
    # 4. 적응형 이진화 (Adaptive Thresholding)
    # 전체 이미지가 아닌 주변 픽셀을 기준으로 임계값을 계산하여,
    # 글자는 완벽한 검은색(0), 배경은 완벽한 흰색(255)으로 확실하게 분리합니다.
    binary = cv2.adaptiveThreshold(
        denoised, 255, 
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
        cv2.THRESH_BINARY, 
        15, 5
    )
    
    return binary

def evaluate_dataset(dataset_dir: Path):
    label_path = dataset_dir / "label.txt"
    if not label_path.is_file():
        print(f"❌ 오류: 라벨 파일('{label_path}')을 찾을 수 없습니다.")
        return

    print("⏳ EasyOCR 모델을 불러오는 중입니다...")
    try:
        reader = easyocr.Reader(['ko', 'en'])
    except Exception as e:
        print(f"❌ EasyOCR 로드 오류: {e}")
        return

    labels = {}
    # csv 형식으로 파일명,사업자번호 로 파싱
    with open(label_path, 'r', encoding='utf-8') as f:
        csv_reader = csv.reader(f)
        for row in csv_reader:
            if len(row) >= 2:
                filename = row[0].strip()
                biz_num = row[1].strip()
                labels[filename] = biz_num

    if not labels:
        print("⚠️ 라벨 파일에서 데이터를 찾을 수 없습니다.")
        return

    total = len(labels)
    correct = 0

    print(f"\n{'='*60}")
    print(f"📊 테스트 데이터 평가 시작 (총 {total}건)")
    print(f"{'='*60}\n")

    for filename, biz_num in labels.items():
        img_path = dataset_dir / filename
        if not img_path.is_file():
            print(f"[{filename}] ⚠️ 이미지 파일 없음 -> 평가 제외")
            continue

        try:
            # 🖼️ 전처리 파이프라인 적용
            preprocessed_img = preprocess_image(str(img_path))
            
            # OCR 수행 (전처리된 numpy 배열 이미지를 EasyOCR에 바로 전달)
            results = reader.readtext(preprocessed_img)
            extracted_texts = [text for (_, text, _) in results]
            
            # 1. OCR 텍스트 리스트 중 하나에 사업자 번호가 그대로 포함되어 있는지 검사
            is_correct = False
            for text in extracted_texts:
                if biz_num in text:
                    is_correct = True
                    break
            
            # 2. 하이픈(-)이나 띄어쓰기 오류로 인한 오답을 방지하기 위한 정규화 검사 (보정 로직)
            if not is_correct:
                biz_num_normalized = biz_num.replace("-", "").replace(" ", "")
                full_text_normalized = "".join(extracted_texts).replace("-", "").replace(" ", "")
                if biz_num_normalized in full_text_normalized:
                    is_correct = True

            status = "✅ 정답" if is_correct else "❌ 오답"
            if is_correct:
                correct += 1
            
            print(f"[{filename}] {status} (정답 라벨: {biz_num})")
            if not is_correct:
                print(f"    -> OCR 예측 결과 리스트: {extracted_texts}")
        
        except Exception as e:
             print(f"[{filename}] ❌ OCR 처리 중 오류: {e}")

    accuracy = (correct / total) * 100 if total > 0 else 0
    print(f"\n{'='*60}")
    print(f"🎯 최종 평가 결과: 정확도 {accuracy:.2f}% ({correct}/{total})")
    print(f"{'='*60}\n")

def main():
    parser = argparse.ArgumentParser(description="EasyOCR 및 OpenCV 전처리를 활용한 이미지 텍스트 추출/평가 스크립트")
    parser.add_argument("target_path", help="텍스트를 추출할 이미지 파일의 경로 또는 평가할 dataset 폴더의 경로")
    
    args = parser.parse_args()
    target_path = Path(args.target_path)
    
    if not target_path.exists():
        print(f"❌ 오류: '{target_path}' 경로를 찾을 수 없습니다.")
        sys.exit(1)

    if target_path.is_dir():
        # 폴더가 입력된 경우 테스트 데이터 세트 평가 로직 수행
        evaluate_dataset(target_path)
    else:
        # 파일이 입력된 경우 기존의 단일 이미지 OCR 추출 수행
        print(f"\n{'='*50}")
        print(f"🔍 텍스트 추출 중: {target_path.name}")
        print("⏳ EasyOCR 모델을 불러오는 중입니다. (최초 실행 시 모델 다운로드로 시간이 소요될 수 있습니다.)")
        print(f"{'='*50}\n")
        
        try:
            # 🖼️ 전처리 파이프라인 적용
            preprocessed_img = preprocess_image(str(target_path))
            
            reader = easyocr.Reader(['ko', 'en'])
            # OCR 수행
            results = reader.readtext(preprocessed_img)
            
            if not results:
                print("⚠️ 이미지에서 추출할 수 있는 텍스트가 없습니다.")
            else:
                print("📜 [ 상세 추출 결과 ]")
                for (bbox, text, prob) in results:
                    print(f" - {text} (신뢰도: {prob:.2f})")
                print("\n")
                
                print("📝 [ 전체 텍스트 모아보기 ]")
                full_text = "\n".join([text for (_, text, _) in results])
                print(f"{full_text}\n")
                
        except Exception as e:
            print(f"❌ 오류 발생: {e}")
            sys.exit(1)

        print(f"{'='*50}")
        print("✅ OCR 작업 완료!")
        print(f"{'='*50}\n")

if __name__ == "__main__":
    main()
