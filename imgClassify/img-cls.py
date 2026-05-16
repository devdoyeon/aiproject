import torch
from torchvision.models import efficientnet_b0, EfficientNet_B0_Weights
from PIL import Image
import requests
from io import BytesIO
# 1. Device 설정
device = "cuda" if torch.cuda.is_available() else "cpu"
# 2. Pretrained EfficientNet-B0 로드
weights = EfficientNet_B0_Weights.DEFAULT
model = efficientnet_b0(weights=weights).to(device)
model.eval()
# 3. 온라인 이미지 로드
image_url = "https://github.com/pytorch/hub/raw/master/images/dog.jpg"
response = requests.get(image_url, timeout=10)
image = Image.open(BytesIO(response.content)).convert("RGB")
# 4. 전처리
preprocess = weights.transforms()
input_tensor = preprocess(image).unsqueeze(0).to(device)
# 5. 추론
with torch.no_grad():
    logits = model(input_tensor)
    probs = torch.softmax(logits, dim=1)
# 6. Top-5 결과 출력
top5_prob, top5_idx = torch.topk(probs, 5)
categories = weights.meta["categories"]
for prob, idx in zip(top5_prob[0], top5_idx[0]):
    print(f"{categories[idx]}: {prob.item():.4f}")