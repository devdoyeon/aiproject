import argparse
import urllib.request
import os
import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

def main():
    parser = argparse.ArgumentParser(description="Lightweight Face Mesh using MediaPipe Tasks API")
    parser.add_argument('--image', type=str, help="Path to local image. If not provided, a sample image from the web will be downloaded and used.")
    args = parser.parse_args()

    image_path = args.image

    if not image_path:
        print("No local image path provided. Downloading a sample face image...")
        # 얼굴이 선명하게 잘 보이는 컴퓨터 비전 표준 테스트 이미지(Lena)를 기본으로 다운받습니다.
        url = "https://raw.githubusercontent.com/opencv/opencv/master/samples/data/lena.jpg"
        image_path = "sample_face_downloaded.jpg"
        try:
            urllib.request.urlretrieve(url, image_path)
            print(f"Sample image saved as {image_path}")
        except Exception:
            print("Failed to download from primary URL. Trying alternative...")
            url2 = "https://raw.githubusercontent.com/spmallick/learnopencv/master/FaceDetectionComparison/models/face1.jpg"
            urllib.request.urlretrieve(url2, image_path)
            print(f"Sample image saved as {image_path}")

    if not os.path.exists(image_path):
        print(f"Error: The file {image_path} does not exist.")
        return

    # Face Landmarker 모델 다운로드 (MediaPipe의 새로운 Tasks API용 모델)
    model_path = "face_landmarker.task"
    if not os.path.exists(model_path):
        print("Downloading Face Landmarker model...")
        model_url = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
        urllib.request.urlretrieve(model_url, model_path)
        print(f"Model saved to {model_path}")

    # MediaPipe Face Landmarker 초기화
    print("Loading MediaPipe Face Landmarker model...")
    base_options = python.BaseOptions(model_asset_path=model_path)
    options = vision.FaceLandmarkerOptions(base_options=base_options,
                                           num_faces=1)
    detector = vision.FaceLandmarker.create_from_options(options)

    print(f"Running inference on {image_path}...")
    # mp.Image 객체로 로드
    mp_image = mp.Image.create_from_file(image_path)
    detection_result = detector.detect(mp_image)

    # 시각화를 위해 OpenCV로 이미지 읽기
    image_cv2 = cv2.imread(image_path)

    if detection_result.face_landmarks:
        # 추출된 468개의 랜드마크 포인트 그리기
        for face_landmarks in detection_result.face_landmarks:
            for landmark in face_landmarks:
                x = int(landmark.x * image_cv2.shape[1])
                y = int(landmark.y * image_cv2.shape[0])
                # 초록색 점으로 랜드마크 표시 (점이 촘촘하여 그물망처럼 보임)
                cv2.circle(image_cv2, (x, y), 1, (0, 255, 0), -1)

        filename = os.path.basename(image_path)
        output_path = f"facemesh_{filename}"
        cv2.imwrite(output_path, image_cv2)
        print(f"Success! Visualized result saved to: {output_path}")
    else:
        print("No face detected in the image.")

if __name__ == "__main__":
    main()
