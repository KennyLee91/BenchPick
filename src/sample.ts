import type { Input } from './model.ts'

// Selected measurements, in source order. Exact benchmark conditions are in the linked table notes.
export const sample: Input = {
  source: 'ultralytics/yolov5 · ImageNet-1K',
  url: 'https://github.com/ultralytics/yolov5/blob/7b7e2590c33eae63b03e4207247ba28d2f1f8212/README.md?plain=1#L346-L376',
  headers: [
    'Model',
    'Top-1 accuracy (%)',
    'Top-5 accuracy (%)',
    'CPU latency (ms)',
    'GPU latency (ms)',
    'Params (M)',
    'FLOPs (B)',
  ],
  rows: [
    ['YOLOv5n-cls', '64.6', '85.4', '0.38', '0.125', '2.5', '0.5'],
    ['YOLOv5s-cls', '71.5', '90.2', '0.89', '0.146', '5.4', '1.4'],
    ['YOLOv5m-cls', '75.9', '92.9', '3.00', '0.239', '12.9', '3.9'],
    ['YOLOv5l-cls', '78.0', '94.0', '5.92', '0.355', '26.5', '8.5'],
    ['YOLOv5x-cls', '79.0', '94.4', '11.34', '0.505', '48.1', '15.9'],
    ['ResNet18', '70.3', '89.5', '2.02', '0.147', '11.7', '3.7'],
    ['ResNet34', '73.9', '91.8', '4.28', '0.270', '21.8', '7.4'],
    ['ResNet50', '76.8', '93.4', '5.46', '0.283', '25.6', '8.5'],
    ['ResNet101', '78.5', '94.3', '10.09', '0.546', '44.5', '15.9'],
    ['EfficientNet_b0', '75.1', '92.4', '1.34', '0.358', '5.3', '1.0'],
    ['EfficientNet_b1', '76.4', '93.2', '2.12', '0.470', '7.8', '1.5'],
    ['EfficientNet_b2', '76.6', '93.4', '2.39', '0.486', '9.1', '1.7'],
    ['EfficientNet_b3', '77.7', '94.0', '3.92', '0.566', '12.2', '2.4'],
  ],
}

export const speech: Input = {
  source: 'SYSTRAN/faster-whisper · Large-v2 GPU',
  url: 'https://github.com/SYSTRAN/faster-whisper/blob/a2c9cae2717c23cc62daf01c0975b9b8e4ce4445/README.md?plain=1#L20-L40',
  headers: ['Implementation', 'Precision', 'Beam size', 'Time', 'VRAM usage'],
  rows: [
    ['openai/whisper', 'fp16', '5', '2m23s', '4708MB'],
    ['whisper.cpp (Flash Attention)', 'fp16', '5', '1m05s', '4127MB'],
    ['transformers (SDPA)', 'fp16', '5', '1m52s', '4960MB'],
    ['faster-whisper', 'fp16', '5', '1m03s', '4525MB'],
    ['faster-whisper (batch_size=8)', 'fp16', '5', '17s', '6090MB'],
    ['faster-whisper', 'int8', '5', '59s', '2926MB'],
    ['faster-whisper (batch_size=8)', 'int8', '5', '16s', '4500MB'],
  ],
}
