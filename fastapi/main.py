from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import Response
from fastapi.templating import Jinja2Templates
from contextlib import asynccontextmanager
import torch
from torchvision.models import efficientnet_b0, EfficientNet_B0_Weights
from PIL import Image
import requests
from io import BytesIO
import time
import os
import urllib.request
import cv2
import numpy as np
from ultralytics import YOLO
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

# 전역 모델 변수들
cls_model = None
cls_weights = None
cls_device = None
cls_preprocess = None
cls_categories = None

yolo_det_model = None
yolo_pose_model = None
mp_face_detector = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global cls_model, cls_weights, cls_device, cls_preprocess, cls_categories
    global yolo_det_model, yolo_pose_model, mp_face_detector
    
    print("[INFO] 모델들을 로드합니다. (초기 1회, 다소 시간이 소요될 수 있습니다)")
    
    # 1. Image Classification 모델 (EfficientNet-B0)
    print("-> Loading EfficientNet-B0...")
    cls_device = "cuda" if torch.cuda.is_available() else "cpu"
    cls_weights = EfficientNet_B0_Weights.DEFAULT
    cls_model = efficientnet_b0(weights=cls_weights).to(cls_device)
    cls_model.eval()
    cls_preprocess = cls_weights.transforms()
    cls_categories = cls_weights.meta["categories"]
    
    # 2. Object Detection 모델 (YOLOv8n)
    print("-> Loading YOLOv8n Object Detection...")
    yolo_det_model = YOLO("yolov8n.pt")
    
    # 3. Pose Estimation 모델 (YOLOv8n-pose)
    print("-> Loading YOLOv8n Pose Estimation...")
    yolo_pose_model = YOLO("yolov8n-pose.pt")
    
    # 4. Face Mesh 모델 (MediaPipe FaceLandmarker)
    print("-> Loading MediaPipe Face Landmarker...")
    model_path = "face_landmarker.task"
    if not os.path.exists(model_path):
        print("   Downloading Face Landmarker model...")
        model_url = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
        urllib.request.urlretrieve(model_url, model_path)
    base_options = python.BaseOptions(model_asset_path=model_path)
    options = vision.FaceLandmarkerOptions(base_options=base_options, num_faces=1)
    mp_face_detector = vision.FaceLandmarker.create_from_options(options)

    print("[INFO] 모든 모델 로드 완료!")
    yield
    print("[INFO] 서버 종료")

app = FastAPI(lifespan=lifespan)

# ==============================================================================
# 공통 모듈 및 유틸리티 함수 (재사용성을 극대화하기 위해 분리된 로직)
# ==============================================================================

async def get_image_bytes(url: Optional[str], file: Optional[UploadFile]):
    """URL 또는 업로드 파일에서 이미지 바이트를 추출하는 공통 함수"""
    if file:
        return await file.read()
    elif url:
        try:
            headers = {"User-Agent": "Mozilla/5.0"}
            response = requests.get(url, timeout=15, headers=headers)
            response.raise_for_status()
            return response.content
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"URL에서 이미지를 불러올 수 없습니다: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="'file' 또는 'url' 중 하나를 필수로 제공해야 합니다.")

def draw_object_detection(img_cv2: np.ndarray) -> np.ndarray:
    """YOLOv8 객체 탐지 수행 후 바운딩 박스를 덧그린 이미지를 반환"""
    results = yolo_det_model(img_cv2)
    return results[0].plot()

def draw_pose_estimation(img_cv2: np.ndarray) -> np.ndarray:
    """YOLOv8 포즈 추정 수행 후 스켈레톤을 덧그린 이미지를 반환"""
    results = yolo_pose_model(img_cv2)
    return results[0].plot()

def draw_face_mesh(img_cv2: np.ndarray) -> np.ndarray:
    """MediaPipe 얼굴 그물망 추정 후 랜드마크를 덧그린 이미지를 반환"""
    img_rgb = cv2.cvtColor(img_cv2, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=img_rgb)
    detection_result = mp_face_detector.detect(mp_image)
    
    annotated_image = img_cv2.copy()
    if detection_result.face_landmarks:
        for face_landmarks in detection_result.face_landmarks:
            for landmark in face_landmarks:
                x = int(landmark.x * annotated_image.shape[1])
                y = int(landmark.y * annotated_image.shape[0])
                cv2.circle(annotated_image, (x, y), 1, (0, 255, 0), -1)
    return annotated_image

def encode_image_response(img_cv2: np.ndarray) -> Response:
    """OpenCV 이미지를 JPEG로 인코딩하여 FastAPI Response 객체로 바로 반환해주는 공통 함수"""
    is_success, buffer = cv2.imencode(".jpg", img_cv2)
    if not is_success:
        raise HTTPException(status_code=500, detail="이미지 인코딩 실패")
    return Response(content=buffer.tobytes(), media_type="image/jpeg")


# ==============================================================================
# API 엔드포인트
# ==============================================================================

templates = Jinja2Templates(directory="templates")

@app.get("/")
def read_root(request: Request):
    return templates.TemplateResponse(request=request, name="index.html")

@app.post("/classify")
async def classify_image(
    url: Optional[str] = Form(None, description="분류할 이미지의 URL"), 
    file: Optional[UploadFile] = File(None, description="분류할 로컬 이미지 파일")
):
    """이미지 분류 API (EfficientNet-B0) - 분석된 결과를 JSON 형태로 반환"""
    contents = await get_image_bytes(url, file)
    image = Image.open(BytesIO(contents)).convert("RGB")

    input_tensor = cls_preprocess(image).unsqueeze(0).to(cls_device)
    
    with torch.no_grad():
        start_time = time.time()
        logits = cls_model(input_tensor)
        end_time = time.time()
        
    inference_time = (end_time - start_time) * 1000
    probs = torch.softmax(logits, dim=1)
    top_probs, top_indices = torch.topk(probs, 5)
    
    results = []
    for prob, idx in zip(top_probs[0], top_indices[0]):
        results.append({"label": cls_categories[idx], "probability": round(prob.item(), 4)})
        
    return {
        "inference_time_ms": round(inference_time, 2),
        "device": cls_device,
        "results": results
    }

@app.post("/detect")
async def detect_objects(
    url: Optional[str] = Form(None, description="객체 탐지할 이미지의 URL"), 
    file: Optional[UploadFile] = File(None, description="객체 탐지할 로컬 이미지 파일")
):
    """객체 탐지 단일 API"""
    contents = await get_image_bytes(url, file)
    img_cv2 = cv2.imdecode(np.frombuffer(contents, np.uint8), cv2.IMREAD_COLOR)
    
    img_cv2 = draw_object_detection(img_cv2)
    return encode_image_response(img_cv2)

@app.post("/pose")
async def estimate_pose(
    url: Optional[str] = Form(None, description="포즈 추정할 이미지의 URL"), 
    file: Optional[UploadFile] = File(None, description="포즈 추정할 로컬 이미지 파일")
):
    """포즈 추정 단일 API"""
    contents = await get_image_bytes(url, file)
    img_cv2 = cv2.imdecode(np.frombuffer(contents, np.uint8), cv2.IMREAD_COLOR)
    
    img_cv2 = draw_pose_estimation(img_cv2)
    return encode_image_response(img_cv2)

@app.post("/facemesh")
async def generate_facemesh(
    url: Optional[str] = Form(None, description="Face Mesh를 그릴 이미지의 URL"), 
    file: Optional[UploadFile] = File(None, description="Face Mesh를 그릴 로컬 이미지 파일")
):
    """얼굴 그물망 단일 API"""
    contents = await get_image_bytes(url, file)
    img_cv2 = cv2.imdecode(np.frombuffer(contents, np.uint8), cv2.IMREAD_COLOR)
    
    img_cv2 = draw_face_mesh(img_cv2)
    return encode_image_response(img_cv2)

@app.post("/all-in-one")
async def process_all_in_one(
    url: Optional[str] = Form(None, description="통합 분석할 이미지의 URL"), 
    file: Optional[UploadFile] = File(None, description="통합 분석할 로컬 이미지 파일")
):
    """[통합 API] 객체 탐지 + 포즈 추정 + 얼굴 그물망을 하나의 이미지에 모두 그려서 반환"""
    contents = await get_image_bytes(url, file)
    img_cv2 = cv2.imdecode(np.frombuffer(contents, np.uint8), cv2.IMREAD_COLOR)
    
    # 각각 독립된 시각화 함수들을 호출하여 하나의 이미지 객체(img_cv2) 위에 차례대로 덧그립니다.
    img_cv2 = draw_face_mesh(img_cv2)       # 얼굴 랜드마크 덧그리기
    img_cv2 = draw_pose_estimation(img_cv2) # 포즈 스켈레톤 덧그리기
    img_cv2 = draw_object_detection(img_cv2)# 바운딩 박스 덧그리기
    
    return encode_image_response(img_cv2)
