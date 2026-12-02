// 智能任务管理系统 —— 后端服务
// 技术栈：Node.js + Express（提供 API 接口 + 托管前端页面）+ Supabase（存数据）

const express = require('express');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// ============================================================================
// 【需要修改的地方 ① 和 ②】把你自己的 Supabase 配置填在下面两行
// 获取位置：Supabase 项目 → 左下角 Project Settings（齿轮）→ API
//   ① Project URL        → 填到 SUPABASE_URL
//   ② anon public key    → 填到 SUPABASE_ANON_KEY（eyJ 开头的一长串）
// 部署到 Vercel 时也可以在 Environment Variables 里配置同名变量，代码会自动优先读环境变量
// ============================================================================
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://sobxecfvvzkczmumruhp.supabase.co'; // ①
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_9HLx9L4Aapo3cexUKDGLGA_AJFz98Wl'; // ②
// ============================================================================

const PRIORITIES = ['高', '中', '低'];

// 检测密钥是否还是占位符，给出比报错更容易看懂的中文提示
const notConfigured = SUPABASE_URL.includes('请替换') || SUPABASE_ANON_KEY.includes('请替换');

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 未配置密钥时，所有接口统一返回友好提示
app.use('/api', (req, res, next) => {
  if (notConfigured) {
    return res.status(500).json({
      error: '还没填 Supabase 密钥：请打开 server.js，把顶部 ①Project URL 和 ②anon public key 换成你自己的值，然后重启服务。'
    });
  }
  next();
});

// ---------------------------------------------------------------------------
// 1. 获取任务列表（支持按优先级筛选），按创建时间倒序
//    GET /api/tasks        全部
//    GET /api/tasks?priority=高
// ---------------------------------------------------------------------------
app.get('/api/tasks', async (req, res) => {
  const { priority } = req.query;

  let query = supabase
    .from('tasks')
    .select('id, title, priority, completed, created_at')
    .order('created_at', { ascending: false });

  if (priority && PRIORITIES.includes(priority)) {
    query = query.eq('priority', priority);
  }

  const { data, error } = await query;
  if (error) {
    return res.status(500).json({ error: `读取任务失败：${error.message}` });
  }
  res.json(data);
});

// ---------------------------------------------------------------------------
// 2. 新增任务
//    POST /api/tasks   body: { title: "写作业", priority: "高" }
// ---------------------------------------------------------------------------
app.post('/api/tasks', async (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  const priority = String(req.body?.priority ?? '中').trim();

  if (!title) {
    return res.status(400).json({ error: '任务标题不能为空' });
  }
  if (title.length > 200) {
    return res.status(400).json({ error: '任务标题太长了（最多 200 字）' });
  }
  if (!PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: '优先级只能是 高 / 中 / 低' });
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert({ title, priority, completed: false })
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: `添加任务失败：${error.message}` });
  }
  res.status(201).json(data);
});

// ---------------------------------------------------------------------------
// 3. 切换完成 / 未完成
//    PATCH /api/tasks/:id   body: { completed: true }
// ---------------------------------------------------------------------------
app.patch('/api/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { completed } = req.body ?? {};

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: '任务编号不正确' });
  }
  if (typeof completed !== 'boolean') {
    return res.status(400).json({ error: 'completed 必须是 true 或 false' });
  }

  const { data, error } = await supabase
    .from('tasks')
    .update({ completed })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: `更新任务失败：${error.message}` });
  }
  if (!data) {
    return res.status(404).json({ error: '没有找到这条任务' });
  }
  res.json(data);
});

// ---------------------------------------------------------------------------
// 4. 删除任务
//    DELETE /api/tasks/:id
// ---------------------------------------------------------------------------
app.delete('/api/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: '任务编号不正确' });
  }

  const { error } = await supabase.from('tasks').delete().eq('id', id);

  if (error) {
    return res.status(500).json({ error: `删除任务失败：${error.message}` });
  }
  res.json({ success: true });
});

// 接口不存在时的兜底
app.use('/api', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

// 本地运行时启动服务；部署到 Vercel 时导出 app
const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`✅ 任务管理系统已启动：http://localhost:${PORT}`);
    if (notConfigured) {
      console.log('⚠️  提醒：server.js 顶部的 Supabase URL / anon key 还没替换，页面会提示“未配置”。');
    }
  });
}

module.exports = app;
