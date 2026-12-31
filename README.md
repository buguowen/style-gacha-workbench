# StyleGacha V2 · 多模型正交视觉抽卡与 XYZ 实验台

> 将「美术风格与摄影视觉」正交拆解为领域专属卡槽，结合 **4 方言模型编译器** 与 **XYZ 单变量对照生成器**，完成 **抽卡洗练探索 → 单变量控制实测 → 沉淀风格锚点 → 积木拼装复用** 的工程化闭环。

## V2 核心架构亮点

1. **领域动态正交槽位（告别一刀切硬套）**
   - **2D 绘画 / 像素系**（二次元 / 美漫 / 传统架上 / 像素）：`物理媒介 + 线条与边界 / 几何造型 / 上色画法 / 细节繁简 + 换皮三件套`
   - **3D 渲染与风格化 CG**：专属 **`材质着色器（Shader）`** 槽位替代线条属性
   - **真实摄影与胶片**：专属 **`光学镜头与景深（Optics）`** + **`曝光与影调曲线（Tone Curve）`** 槽位
   - **Layer 0 抗绑架开关**：默认「纯过滤·不注入」，避免 `anime` / `comic` 等强先验词覆盖 Layer 2 无线或跨界画法。
2. **零粉红大象纯正向词库（176 张画风卡 + 94 项导演内容积木）**
   - 每张卡结构化存储 `short`（高密度短语）/ `natural`（自然语言）/ `booru`（标准 Tag）/ `negative`（对冲负向词），正文中严格剔除 `no / zero / without / omitted` 等反向词泄漏。
3. **4 方言多模型编译器**
   - `Nano Banana · 云端多模态`：自然语言 + 正向防翻车护栏
   - `FLUX.2 Klein 4B · 蒸馏短句`：~60-80 词高密度纯正向短句，自动过滤粉红大象护栏
   - `FLUX Base / Qwen · CFG>1`：自然语言正向 + 自动汇总独立 `Negative Prompt` 复制框
   - `Illustrious / Anima · Tag`：Booru 正向 Tag + 独立 `Negative Tags` 复制框
4. **XYZ 单变量对照生成器**
   - 锁定其余 7 个槽位与白板主体，对任意 1 槽勾选 2~8 张候选卡一键生成 `A/B/C/D...` 对照队列，支持一键复制全部或导出 `UTF-8-SIG` 批处理 CSV。

## 本地运行与打包

```bash
npm install
npm run dev          # 本地开发预览
npm run build        # 常规静态构建（dist/）
npm run build:single # 单文件离线 HTML 打包（dist-single/index.html）
```
