# BenchPick 使用说明

在 GitHub 上读性能表时，先选一列作为约束，再选一列作为目标。比如限制 CPU 延迟不超过 3 ms，找出表中 Top-1 准确率最高的模型。

**[直接试用](https://kennylee91.github.io/BenchPick/?lang=zh) · [下载扩展](https://github.com/KennyLee91/BenchPick/releases/latest/download/BenchPick.zip) · [下载离线版](https://github.com/KennyLee91/BenchPick/releases/latest/download/BenchPick.html)**

## 用两个案例试一下

[图像分类](https://kennylee91.github.io/BenchPick/?lang=zh)采用 [YOLOv5 分类表](https://github.com/ultralytics/yolov5/blob/7b7e2590c33eae63b03e4207247ba28d2f1f8212/README.md?plain=1#L346-L376)中的 13 个模型。3 ms 以内有 7 个模型，EfficientNet_b2 以 2.39 ms 和 76.6% 的 Top-1 准确率排在第一。点“下一档”，放宽到 3.92 ms，入选的 EfficientNet_b3 提高了 1.1 个百分点。

[语音转写](https://kennylee91.github.io/BenchPick/?example=speech&lang=zh)使用 [faster-whisper 的 GPU 性能表](https://github.com/SYSTRAN/faster-whisper/blob/a2c9cae2717c23cc62daf01c0975b9b8e4ce4445/README.md?plain=1#L20-L40)。显存上限 4,000 MB 时，入选的 int8 配置耗时 59 秒。调到 4,500 MB，就能选到批大小为 8、耗时 16 秒的配置。请注意批大小也变了。

这些数值来自原作者报告的特定评测条件。插件不会在你的设备上执行模型。

## 在 GitHub 上使用

1. 解压 Release 里的 BenchPick.zip。Chrome 或 Edge 需 116 及以上版本。
2. 打开 `chrome://extensions` 或 `edge://extensions`，启用开发者模式，点“加载解压缩的扩展”，选择含 `manifest.json` 的目录。
3. 刷新 [YOLOv5 页面](https://github.com/ultralytics/yolov5)，展开 Classification Checkpoints，点击表格上方的 BenchPick。
4. 左侧选 CPU latency，方向调为越低越好。右侧选 Acc top1，方向调为越高越好。输入 3 或拖动滑块。
5. 点击图上的点，检查是否存在两项指标都不差且至少一项更好的替代项。按 Esc 返回。点击“核对数据”检查原始单元格。

也可以点浏览器工具栏的插件图标，粘贴一张 Markdown 表或从电子表格复制的制表符分隔数据。支持表头、名称和两列以上数字，最多 2,000 行、64 列。暂时无法可靠处理嵌套表格、合并的数据列和范围值。

## 如何解释结果

- 包含等于约束边界的行。目标相同时优先选择约束指标更好的行。两项都相同则保留并列。
- 帕累托前沿按全部可比较行计算。前沿上的点不被其他点支配。连接线只帮助读图，不代表测量过中间位置。
- 默认使用中心值。若有 ± 数值，可切换到各自的不利端点。缺失波动值按零处理。这是敏感性检查，不能据此判断统计显著性。
- 核对指标方向、单位、硬件、数据集、精度与评测方式。缺失或不兼容的数字会以 × 标出。

## 分享前

分析在当前标签页完成。交互 HTML 包含整张解析后的表格与来源，私有仓库的数据也可能在其中。请先检查内容。也可以只导出 SVG 或复制 Markdown。需要固定版本时，先在 GitHub 打开指向具体提交的文件链接。

遇到识别错误，欢迎[提交公开示例](https://github.com/KennyLee91/BenchPick/issues/new)，附上预期的约束列、目标列和应当入选的行。
