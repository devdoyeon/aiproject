import argparse
import urllib.request
import os
import cv2
from ultralytics import YOLO

def main():
    parser = argparse.ArgumentParser(description="Lightweight Pose Estimation using YOLOv8n-pose")
    parser.add_argument('--image', type=str, help="Path to local image. If not provided, a sample image from the web will be downloaded and used.")
    args = parser.parse_args()

    image_path = args.image

    if not image_path:
        print("No local image path provided. Downloading a sample image...")
        # pose 추론에 적합한 사람이 여러 명 있는 버스 이미지를 샘플로 사용합니다.
        url = "https://raw.githubusercontent.com/ultralytics/yolov5/master/data/images/bus.jpg"
        image_path = "sample_pose_downloaded.jpg"
        urllib.request.urlretrieve(url, image_path)
        print(f"Sample image saved as {image_path}")

    if not os.path.exists(image_path):
        print(f"Error: The file {image_path} does not exist.")
        return

    # Load YOLOv8 nano pose model (lightweight, automatically downloaded if not found)
    print("Loading YOLOv8n-pose model...")
    model = YOLO("yolov8n-pose.pt")

    # Run inference
    print(f"Running inference on {image_path}...")
    results = model(image_path)

    # Visualize and save the result
    for r in results:
        im_array = r.plot()  # plot a BGR numpy array of predictions with skeleton
        
        filename = os.path.basename(image_path)
        output_path = f"pose_{filename}"
        
        cv2.imwrite(output_path, im_array)
        print(f"Success! Visualized result saved to: {output_path}")

if __name__ == "__main__":
    main()
