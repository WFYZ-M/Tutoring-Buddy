PRAGMA foreign_keys = ON;

-- 1. 学生主表（含地址、路线耗时、性格与家长印象、个人备注）
CREATE TABLE IF NOT EXISTS students (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_code    TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    age             INTEGER,
    gender          TEXT,
    grade           TEXT,
    electives       TEXT,
    subject         TEXT,
    parent_contact  TEXT,
    address         TEXT,
    commute_route   TEXT,
    teaching_mode   TEXT NOT NULL DEFAULT 'offline',
    online_platform TEXT DEFAULT '',
    student_persona TEXT,
    parent_persona  TEXT,
    personal_memo   TEXT,
    reminders_json  TEXT DEFAULT '[]',
    hourly_rate     REAL DEFAULT 0,
    status          TEXT NOT NULL DEFAULT 'active',
    created_at      TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at      TEXT DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    deleted_at      TEXT DEFAULT NULL
);

-- 2. 授课日历与课时记录表
CREATE TABLE IF NOT EXISTS lessons (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    lesson_datetime TEXT NOT NULL,
    duration_hours  REAL NOT NULL DEFAULT 2.0,
    chapter         TEXT NOT NULL,
    homework_status TEXT DEFAULT 'completed',
    status          TEXT NOT NULL DEFAULT 'scheduled', -- scheduled / completed / canceled
    summary         TEXT,
    created_at      TEXT DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    updated_at      TEXT,
    deleted_at      TEXT DEFAULT NULL
);

-- 3. 测验与成绩折线图数据表
CREATE TABLE IF NOT EXISTS assessments (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    exam_date       TEXT NOT NULL,
    exam_name       TEXT NOT NULL,
    subject         TEXT NOT NULL,
    score           REAL NOT NULL,
    full_score      REAL NOT NULL DEFAULT 150.0,
    weak_points     TEXT,
    created_at      TEXT DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    updated_at      TEXT,
    deleted_at      TEXT DEFAULT NULL
);

-- 4. 资料、错题与薄弱分析附件索引表（仅存相对路径）
CREATE TABLE IF NOT EXISTS materials (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    lesson_id       INTEGER REFERENCES lessons(id) ON DELETE SET NULL,
    title           TEXT NOT NULL,
    category        TEXT NOT NULL, -- handout / exam / homework / mistake / weakness_source
    relative_path   TEXT NOT NULL,
    note            TEXT,
    mastery_status  TEXT DEFAULT 'unmastered',
    created_at      TEXT DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    updated_at      TEXT,
    deleted_at      TEXT DEFAULT NULL
);

-- 5. 学生薄弱分析报告表（支持手写或 AI 生成版本留痕）
CREATE TABLE IF NOT EXISTS weakness_reports (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    source_type     TEXT NOT NULL DEFAULT 'manual', -- manual / ai
    model_used      TEXT,
    tags_json       TEXT, -- JSON array of weak knowledge points
    content         TEXT NOT NULL,
    created_at      TEXT DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    updated_at      TEXT,
    deleted_at      TEXT DEFAULT NULL
);

-- 6. 学生收支记账表（参考蜜蜂记账）
CREATE TABLE IF NOT EXISTS ledger_entries (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    lesson_id       INTEGER REFERENCES lessons(id) ON DELETE SET NULL,
    entry_date      TEXT NOT NULL,
    entry_type      TEXT NOT NULL CHECK (entry_type IN ('income', 'expense')),
    category        TEXT NOT NULL, -- 课时费 / 交通费 / 资料打印 等
    amount          REAL NOT NULL,
    note            TEXT,
    attachment_path TEXT,
    created_at      TEXT DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    updated_at      TEXT,
    deleted_at      TEXT DEFAULT NULL
);

-- 7. 老师个人简历表
CREATE TABLE IF NOT EXISTS tutor_resume (
    id              INTEGER PRIMARY KEY CHECK (id = 1),
    display_name    TEXT,
    tagline         TEXT,
    education       TEXT,
    subjects_json   TEXT,
    highlights_json TEXT,
    updated_at      TEXT DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    deleted_at      TEXT DEFAULT NULL
);

-- 8. 多大模型 API 预设配置表（OpenAI 兼容协议）
CREATE TABLE IF NOT EXISTS api_profiles (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    base_url        TEXT NOT NULL,
    model_name      TEXT NOT NULL,
    api_key         TEXT NOT NULL,
    is_active       INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT DEFAULT (datetime('now', 'localtime'))
);

-- 9. 学生随手记表
CREATE TABLE IF NOT EXISTS student_quick_notes (
    id              TEXT PRIMARY KEY,
    student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    tag             TEXT NOT NULL DEFAULT '随想',
    content         TEXT NOT NULL,
    created_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    sync_uuid       TEXT,
    updated_at      TEXT,
    deleted_at      TEXT DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_quick_notes_student_time
    ON student_quick_notes (student_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_sync_uuid ON students(sync_uuid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_lessons_sync_uuid ON lessons(sync_uuid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_assessments_sync_uuid ON assessments(sync_uuid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_materials_sync_uuid ON materials(sync_uuid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_weakness_reports_sync_uuid ON weakness_reports(sync_uuid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_entries_sync_uuid ON ledger_entries(sync_uuid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tutor_resume_sync_uuid ON tutor_resume(sync_uuid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_quick_notes_sync_uuid ON student_quick_notes(sync_uuid);
