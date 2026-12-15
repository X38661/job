# AI 求职助手网站（V1）

基于 Next.js + DeepSeek API + 前端 PDF 文本提取（`pdfjs-dist`）实现的 AI 求职助手，帮助求职者根据目标岗位快速优化求职材料。

## 功能亮点
- **前端 PDF 简历提取**：在浏览器本地通过 `pdfjs-dist` 提取文本，无需上传文件落盘。
- **目标岗位描述对比**：结合简历与 JD，通过 Next.js 服务端接口安全调用 DeepSeek API。
- **四大结构化分析模块**：
  1. 岗位匹配度分析（综合评分、核心匹配亮点、能力差距与风险）
  2. 简历优化建议（按模块与优先级输出修改建议、改写示例与推荐关键词）
  3. 针对该岗位的定制求职信（支持一键复制）
  4. 10 个可能的面试问题与参考回答（支持折叠展开与复制）
- **无数据库设计**：第一版不使用数据库，分析结果保存在当前页面状态中，刷新即清空。

## 本地启动步骤

1. 安装依赖（若尚未安装）：
   ```bash
   npm install
   ```

2. 配置环境变量（复制 `.env.example` 为 `.env.local` 并填入你的 DeepSeek API Key）：
   ```bash
   cp .env.example .env.local
   ```
   编辑 `.env.local`：
   ```env
   DEEPSEEK_API_KEY=sk-你的真实Key
   DEEPSEEK_BASE_URL=https://api.deepseek.com
   DEEPSEEK_MODEL=deepseek-chat
   ```

3. 启动开发服务器：
   ```bash
   npm run dev
   ```
   打开浏览器访问 `http://localhost:3000`。
