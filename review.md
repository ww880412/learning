# 间隔复习队列

> 由 build.mjs 从 data/review.json 生成，不要手改本文件。
> 跨设备以本文件为准。`learned` 是「学完了」的北京日期，点学完不会自动排复习。只有 `joined`（用户点「加入复习」的北京日期）存在时才有 `reviews`。间隔 1、3、7、14、30 天，从 `joined` 当天算起，不从学完日算。取消复习会去掉 `joined` 和 `reviews`，留下 `joinAt`，`learned` 保留。
> 浏览器：`done:<路径>` 只记学完；`rev-join:<条目 id>` 是待上传的加入或取消（`{joined, at}`）；`rev-op:<条目 id>` / `rev-done:<条目 id>` 只作用在已经加入的条目上。没加入的旧操作不会把复习写回来。有令牌时这些操作写入 `data/review.json`。勾完的那一行当天还留在「今日」里，算进「已看」，第二天消失。地址加 `?today=YYYY-MM-DD` 可以自查。
> 内容 bot 加新篇时写 `{item, start, reviews: []}`，没有开始日期就省略 `start`。不要写 `joined`，不要预填 `reviews`。构建会把没有 `joined` 的 `reviews` 清掉。

| 内容 | 学完 | 加入复习 | 开始 | 第 1 天 | 第 3 天 | 第 7 天 | 第 14 天 | 第 30 天 |
|---|---|---|---|---|---|---|---|---|
| L01 用 200 行代码写一个 Claude Code（智能体循环） | 2026-10-12 | — | 2026-10-11 | — | — | — | — | — |
| 黄同学h 入职大厂两个月，我的 AI 开发心得 | 2026-10-23 | — | 2026-10-11 | — | — | — | — | — |
| L01 Course intro + the AI coding landscape（从 Typist 到 Curator） | — | — | 2026-10-12 | — | — | — | — | — |
| 腾讯技术工程 两万字长文｜手把手带你趟过 AI Coding 深水区：编码让位，人退到哪里 | — | — | 2026-10-12 | — | — | — | — | — |
| Anthropic 工作坊 Claude Managed Agents：把大脑和手拆开（AI Engineer World's Fair 2026） | 2026-10-28 | — | 2026-10-14 | — | — | — | — | — |
| Holon 博客 AI 自动交付流如何保证质量：四层验证与验收防线 | 2026-10-28 | — | 2026-10-15 | — | — | — | — | — |
| Felix Rieseberg 如何变得更有雄心：写给与模型协作的人类使用指南 | 2026-10-25 | — | 2026-10-15 | — | — | — | — | — |
| L02 拆开一个前沿编码智能体（Harness 的 8 个组件） | — | — | 2026-10-17 | — | — | — | — | — |
| L02 How LLMs Code (Under the Hood) | — | — | 2026-10-17 | — | — | — | — | — |
| L01 AI Agent-1：解剖小龍蝦（以 OpenClaw 为例） | — | — | 2026-10-17 | — | — | — | — | — |
| 张立行 吃一堑，长一智：Agent 时代的两个关键词 Context 与 Loop | — | — | 2026-10-23 | — | — | — | — | — |
| Itamar Friedman 通往 L4 软件工程：Agentic SDLC 还不等于软件工厂 | — | — | 2026-10-24 | — | — | — | — | — |
| 大淘宝技术 AI 驱动研发体系的实践和思考 | — | — | 2026-10-28 | — | — | — | — | — |
| 大淘宝技术 天猫技术大型 AI 项目的研发协同实践 | — | — | 2026-10-28 | — | — | — | — | — |
| PaperWeekly RSI全景综述来了！从Prompt到自动科研，四大技术路线全梳理 | — | — | 2026-10-28 | — | — | — | — | — |
| 腾讯技术工程 别只盯着AI Coding，真正的变化发生在整个研发流程 | — | — | 2026-10-28 | — | — | — | — | — |
| L03 The Big Three: Context, Model, Prompt | — | — | 2026-10-28 | — | — | — | — | — |
| L04 Spec-Driven Development | — | — | 2026-10-28 | — | — | — | — | — |
| L05 Modern agentic CLIs | — | — | 2026-10-28 | — | — | — | — | — |
| L06 From pair-coding to agent orchestration | — | — | 2026-10-28 | — | — | — | — | — |
| L07 Inside the Call: Messages, Streams, and Tool Calls | — | — | 2026-10-28 | — | — | — | — | — |
| L08 Hackathon 1 Briefing | — | — | 2026-10-28 | — | — | — | — | — |
| L09 Stop conditions and the approval layer | — | — | 2026-10-28 | — | — | — | — | — |
| L10 Skills and the Elephant-Goldfish Model | — | — | 2026-10-28 | — | — | — | — | — |
| L11 Guardrails: Errors, Retries and Approval Gates | — | — | 2026-10-28 | — | — | — | — | — |
| L13 Browser Extensions and Assistants You Can Text | — | — | 2026-10-28 | — | — | — | — | — |
| L14 Subagents | — | — | 2026-10-28 | — | — | — | — | — |
| L15 Compaction and Prompt Caching | — | — | 2026-10-28 | — | — | — | — | — |
| L16 Agent Memory | — | — | 2026-10-28 | — | — | — | — | — |
| L03 高级提示与复杂代码库的上下文工程（RePPIT） | — | — | 2026-10-28 | — | — | — | — | — |
| L04 MCP 与工具调用（从 M×N 到 M+N，code mode） | — | — | 2026-10-28 | — | — | — | — | — |
| L05 Agent Skills 最佳实践 | — | — | 2026-10-28 | — | — | — | — | — |
| L06 客座 Lee Robinson：常驻 agent 是怎么工作的 | — | — | 2026-10-28 | — | — | — | — | — |
| L07 定制你的 agent 配置（AGENTS.md、hooks、skills、subagents） | — | — | 2026-10-28 | — | — | — | — | — |
| L09 让代码库为 agent 做好准备，以及后台编码 agent 工作流 | — | — | 2026-10-28 | — | — | — | — | — |
| L11 Agentic 代码审查：最佳实践与架构 | — | — | 2026-10-28 | — | — | — | — | — |
| DeepSeek Harness 团队 Super-agent 设计探索：让人只做决策和验收 | — | — | 2026-11-01 | — | — | — | — | — |
| L01 课程概览——从规模定律到会自我改进的 agent | — | — | 2026-11-01 | — | — | — | — | — |
| L02 推理时算力扩展——多采样、怎么挑、怎么组合 | — | — | 2026-11-01 | — | — | — | — | — |
| L03 可靠验证——从结果打分到逐步打分，再到弱验证器集成 | — | — | 2026-11-01 | — | — | — | — | — |
| L04 从工具和代码的反馈中学习——ReAct、RLEF 与 Constitutional AI | — | — | 2026-11-01 | — | — | — | — | — |
| L05 规划与多步推理——LATS 树搜索、SPRINT 并行规划、SWiRL 多步 RL | — | — | 2026-11-01 | — | — | — | — | — |
| L06 训练时扩展与 RL——STaR、DeepSeekMath 的 GRPO、DAPO | — | — | 2026-11-01 | — | — | — | — | — |
| L07 用搜索自我改进——AlphaCode、AlphaCode 2 与 Search-o1 | — | — | 2026-11-01 | — | — | — | — | — |
| L08 agent 评测与长任务——METR 时间跨度、GDPval、DeepScholar-Bench | — | — | 2026-11-01 | — | — | — | — | — |
| L09 未来研究方向——多样性、自我验证、自出题与每瓦智能 | — | — | 2026-11-01 | — | — | — | — | — |
| Xudong Han / LangChain 后台任务不再堵住主循环：LangChain 的异步子任务 | — | — | 2026-11-07 | — | — | — | — | — |
| Anthropic Agent 记忆的部件：记下、整理、表示、核对 | — | — | 2026-11-07 | — | — | — | — | — |
| Addy Osmani 写代码的 agent，把你做成了管理者 | — | — | 2026-11-08 | — | — | — | — | — |
| 腾讯研究院 迈向AI原生组织：腾讯的探索样本 | — | — | 2026-11-04 | — | — | — | — | — |
| Smartpig / LangChain Managed Deep Agents v0.10：给 Agent 一个浏览器，把长任务放到后台 | — | — | 2026-11-09 | — | — | — | — | — |
| 旺旺 / Jev Engineering PDF Jev Engineering：KV cache 怎样决定 coding agent 的设计 | — | — | 2026-11-10 | — | — | — | — | — |
| wibus.松 / Lody Agent 怎样睡下再被事件叫醒：Lody Automation 的持久化基底 | — | — | 2026-11-12 | — | — | — | — | — |
| William Hu 常驻 agent：多数时间在休眠 | — | — | 2026-11-15 | — | — | — | — | — |
| Feicai 用 Grok Bot + Codex 搭建多 Agent 团队：从架构设计到落地 | — | — | 2026-11-15 | — | — | — | — | — |
| Addy Osmani Claude Code 团队怎样用证据做验证 | — | — | 2026-11-17 | — | — | — | — | — |
| Lauren Tan All Code Is Slop：把重复的错收成检查 | — | — | 2026-11-17 | — | — | — | — | — |
| jexchan 推荐一本书：AI 时代的软件工程手册 | — | — | 2026-11-18 | — | — | — | — | — |
| River Leaf AI 编程多智能体编排层 / 控制面产品综述 | 2026-11-27 | — | 2026-11-22 | — | — | — | — | — |
| Harrison Chase How to build a knowledge factory：把公司经验变成智能体下次能用的知识 | — | — | 2026-11-22 | — | — | — | — | — |
| Tao Wang 主流大模型厂商在“记忆”上的探索路线 | — | — | 2026-12-01 | — | — | — | — | — |
| LofiSu Anthropic Agent Infra 阅读路线 | — | — | 2026-12-01 | — | — | — | — | — |
| Addy Osmani 你的雄心才是 Agent 的瓶颈 | — | — | 2026-12-02 | — | — | — | — | — |
| SylanV 生产级 Agent 背后的 Agent Runtime | — | — | 2026-12-02 | — | — | — | — | — |
| riba2534 常驻 Agent 系统架构分析：深度解读 Anthropic《Building always-on agents》 | — | — | 2026-12-02 | — | — | — | — | — |
| LangChain Building Persistent Agents：持续型智能体怎样自己安排工作、观察进步并守住权限边界 | — | — | 2026-12-13 | — | — | — | — | — |
| Addy Osmani 用不用 AI 智能体，怎样才能写出好文章？ | — | — | 2026-12-08 | — | — | — | — | — |
| Remy Li Harness Engineering：如何设计生产级 AI Agent | — | — | 2026-12-10 | — | — | — | — | — |
| Ben Holmes / Warp 如何搭建会自我改进的软件工厂 | — | — | 2026-12-09 | — | — | — | — | — |
| Cloris Personal Agent 生态笔记 | — | — | 2026-12-03 | — | — | — | — | — |
| Leo 土豆姐的 22 条 AI 提示词 · Leo 中文整理 | — | — | 2026-11-30 | — | — | — | — | — |
| Harrison Chase 工单系统为何对智能体格外有效 | — | — | 2026-12-05 | — | — | — | — | — |
| Maarten Grootendorst 智能体框架图解 · A Visual Guide to Agent Harnesses | — | — | 2026-11-30 | — | — | — | — | — |
| poteto 用评测判断哪些 Agent 指令值得占用上下文 | — | — | 2026-12-03 | — | — | — | — | — |
| Ashpreet Bedi 公司的主动式 Agent 平台 | 2026-12-16 | — | 2026-12-12 | — | — | — | — | — |
| ssldy Agent Context Engineering | — | — | 2026-12-11 | — | — | — | — | — |
| Ashpreet Bedi 如何为公司搭建主动型 Agent | 2026-12-16 | — | 2026-12-15 | — | — | — | — | — |
| Han Wang The future is proactive | — | — | 2026-12-15 | — | — | — | — | — |
| Uber Engineering Uber SWE Benchmark 用已合并的 PR 给编程代理打分 | — | — | 2026-12-16 | — | — | — | — | — |
| Addy Osmani 编程智能体的测试方法 | — | — | 2026-12-18 | — | — | — | — | — |
| 黑羽恋梦 AI Coding 实战手册：如何才能把 AI 写的代码测到敢上线 | — | — | 2026-12-18 | — | — | — | — | — |
| Nathan Drezner 构建持久化智能体的六大模式 | — | — | 2026-12-20 | — | — | — | — | — |
| Anthropic 迈向 AI 原生研发流程：从哪开始、怎么落地 | — | — | 2026-12-21 | — | — | — | — | — |
| 野生观察员 下一代 AI 产品思考：常驻 Agent 的双层会话架构、长期委托与三个取舍 | — | — | 2026-12-22 | — | — | — | — | — |
| Boris Cherny 我们正在进入软件奇点：当构建软件比规划更快 | — | — | 2026-12-22 | — | — | — | — | — |
| Praveen Neppalli · Uber 从 AI 辅助到 AI 原生企业：Uber 的 2026 演进复盘 | 2026-12-28 | — | 2026-12-24 | — | — | — | — | — |
| Grok Build 给 Agent 立规矩：2 位工程师、7 个项目一个月合并 6,806 个 Android PR | — | — | 2026-12-24 | — | — | — | — | — |
| MiniMax Bunny × LoopX 面向人类注意力的 Harness 工程：MiniMax Bunny 核心机制 × LoopX 任务语义引擎 | — | — | 2026-12-26 | — | — | — | — | — |
| L10 客座 Eno Reyes（Factory）：可验证即可解 | — | — | 2026-12-27 | — | — | — | — | — |
| L15 后台 Agent：异步派发与云端流水线 | — | — | 2026-12-27 | — | — | — | — | — |
| L16 客座 Rajesh Bhatia（Cloudflare）：走出笔记本的后台 Agent 架构 | — | — | 2026-12-27 | — | — | — | — | — |
| L17 软件工厂与自我改进软件系统 | — | — | 2026-12-27 | — | — | — | — | — |
| L19 打造 AI 原生团队：MCP 门户、LLM 网关与成本路由 | — | — | 2026-12-27 | — | — | — | — | — |
| L20 软件品味与留给人类的未来 | — | — | 2026-12-27 | — | — | — | — | — |
| Addy Osmani Addy Osmani：Claude Code 团队怎样做代码审查 | — | — | 2026-12-27 | — | — | — | — | — |
| Addy Osmani Addy Osmani：我怎样用 Claude Code 做完整应用 | — | — | 2026-12-27 | — | — | — | — | — |
| Addy Osmani · 专题总览 专题总览：Addy Osmani 的 Agent 时代人机协作 8 讲 | — | — | 2026-12-27 | — | — | — | — | — |
| Prayag Prayag：给 Claude Code 搭一套能自己验证并开草稿 PR 的闭环 | — | — | 2026-12-28 | — | — | — | — | — |
| L02 AI Agent-2：Context Engineering、Agent 互动、对学术研究的冲击 | — | — | — | — | — | — | — | — |
| L03 加快语言模型生成速度：Flash Attention + KV Cache | — | — | — | — | — | — | — | — |
| L04 Positional Embedding：Sinusoidal、ALiBi、RoPE、长度外推与 NoPE/DroPE | — | — | — | — | — | — | — | — |
| L05 Harness Engineering：驾驭模型的缰绳 | — | — | — | — | — | — | — | — |
| L06 Self-Correction：改 Inference / Harness / 模型参数 | — | — | — | — | — | — | — | — |
| L07 人工智慧能否自我成長（上）：自己订 Loss、训弱模型 | — | — | — | — | — | — | — | — |
| L08 人工智慧能否自我成長（下）：改进 Harness 与学会学习 | — | — | — | — | — | — | — | — |
| L01 导论：从语言模型到自我进化的 AI | — | — | — | — | — | — | — | — |
| L02 Context evolution 1：Prompt optimization · Memory, tools, knowledge | — | — | — | — | — | — | — | — |
| L03 Context evolution 2：LLMs as optimizers · LLMs for discovery | — | — | — | — | — | — | — | — |
| L04 Harness evolution 1：Harness components · Agent memory · Tool and skill evolution | — | — | — | — | — | — | — | — |
| L05 Harness evolution 2：Multi-agent systems · Multi-agent evolution · Harness engineering tutorial | — | — | — | — | — | — | — | — |
| Tw93 Tw93 的 20 条 AI Coding 规则，和评论区推荐 | 2027-01-01 | — | — | — | — | — | — | — |
| 合集 Grok Bot 上手合集：入门、找模板、搭团队、进阶与风险 | — | — | — | — | — | — | — | — |
| Addy Osmani Addy Osmani：Agent 替你干活时，怎样保住自己的批判性思维 | — | — | 2026-11-03 | — | — | — | — | — |
| W11 Proactive Agents——Agent 何时该自己出手 | — | — | 2026-12-07 | — | — | — | — | — |
| RonnyHe RonnyHe：从黎曼猜想到 Always-on Universal Agent | — | — | 2026-12-28 | — | — | — | — | — |
| 我喜欢秋天 我喜欢秋天：深入理解 Claude Projects，告别多 session 对话时代 | — | — | 2026-12-30 | — | — | — | — | — |
| royalun royalun：Agent 自进化的下一站，让 AI 自己创造工具、优化工作流、重构执行架构 | — | — | 2026-12-30 | — | — | — | — | — |
