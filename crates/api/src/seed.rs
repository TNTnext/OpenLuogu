use crate::auth::hash_password;
use anyhow::Context;
use sqlx::PgPool;
use uuid::Uuid;

const ADMIN_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_0001);
const P1000_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1000);
const P1001_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1001);
const P1002_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1002);
const P1003_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1003);
const P1004_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1004);
const P1005_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1005);
const P1006_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1006);
const P1007_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1007);
const P1008_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1008);

pub async fn seed_demo(pool: &PgPool) -> anyhow::Result<()> {
    let admin_password =
        std::env::var("ADMIN_PASSWORD").unwrap_or_else(|_| "OpenLuogu2026!".to_owned());
    let password_hash = hash_password(&admin_password).map_err(|err| anyhow::anyhow!(err))?;
    let admin_handle = std::env::var("ADMIN_USERNAME").unwrap_or_else(|_| "admin".to_owned());

    sqlx::query(
        r#"
        INSERT INTO users (id, handle, email, password_hash, display_name, role, bio)
        VALUES ($1, $2, 'admin@openluogu.local', $3, 'OpenLuogu Admin', 'admin', '站点管理员')
        ON CONFLICT (handle) DO NOTHING
        "#,
    )
    .bind(ADMIN_ID)
    .bind(admin_handle)
    .bind(password_hash)
    .execute(pool)
    .await
    .context("seed admin")?;

    seed_problem(
        pool,
        P1000_ID,
        "A1000",
        "A+B Problem",
        1,
        &["入门", "模拟"],
        "输入两个整数 $a$ 和 $b$，输出它们的和。",
        "一行两个整数 $a,b$。",
        "输出一个整数，表示 $a+b$。",
        &[("1 2", "3")],
        &[("1 2", "3"), ("100 200", "300"), ("-5 8", "3")],
    )
    .await?;

    seed_problem(
        pool,
        P1001_ID,
        "A1001",
        "区间求和",
        2,
        &["前缀和", "数组"],
        "给定长度为 $n$ 的整数序列和 $q$ 次询问，每次求区间 $[l,r]$ 的元素和。",
        "第一行 $n,q$。第二行 $n$ 个整数。接下来 $q$ 行每行 $l,r$。",
        "对于每个询问输出区间和，每个答案占一行。",
        &[("5 2\n1 2 3 4 5\n1 3\n2 5", "6\n14")],
        &[("5 2\n1 2 3 4 5\n1 3\n2 5", "6\n14")],
    )
    .await?;

    seed_problem(
        pool,
        P1002_ID,
        "A1002",
        "最大子段和",
        4,
        &["动态规划", "贪心"],
        "给定整数序列，求连续非空子段的最大和。",
        "第一行整数 $n$。第二行 $n$ 个整数。",
        "输出最大子段和。",
        &[("6\n-2 1 -3 4 -1 2", "5")],
        &[("6\n-2 1 -3 4 -1 2", "5"), ("3\n-3 -1 -2", "-1")],
    )
    .await?;

    seed_problem(
        pool,
        P1003_ID,
        "A1003",
        "有序数组中的二分查找",
        2,
        &["二分", "查找"],
        "给定一个非递减整数序列和 $q$ 次查询，每次查询一个整数第一次出现的位置。",
        "第一行 $n,q$。第二行 $n$ 个整数。接下来 $q$ 行每行一个待查询整数。",
        "对于每次查询输出第一次出现的下标（从 1 开始）；不存在输出 `-1`。",
        &[("6 3\n1 2 2 3 5 8\n2\n4\n8", "2\n-1\n6")],
        &[
            ("6 3\n1 2 2 3 5 8\n2\n4\n8", "2\n-1\n6"),
            ("5 2\n-3 0 0 7 9\n0\n9", "2\n5"),
        ],
    )
    .await?;

    seed_problem(
        pool,
        P1004_ID,
        "A1004",
        "单源最短路径",
        5,
        &["图论", "最短路", "堆"],
        "给定 $n$ 个点、$m$ 条有向非负权边和起点 $s$，求 $s$ 到每个点的最短距离。",
        "第一行 $n,m,s$。接下来 $m$ 行每行三个整数 $u,v,w$，表示一条边。",
        "输出 $n$ 个整数，表示从 $s$ 到各点的最短距离；不可达输出 `-1`。",
        &[("4 4 1\n1 2 3\n1 3 1\n3 2 1\n2 4 2", "0 2 1 4")],
        &[("4 4 1\n1 2 3\n1 3 1\n3 2 1\n2 4 2", "0 2 1 4")],
    )
    .await?;

    seed_problem(
        pool,
        P1005_ID,
        "A1005",
        "括号序列",
        4,
        &["字符串", "栈", "动态规划"],
        "给定一个只包含括号的字符串，判断它是否为合法的括号序列。",
        "一行一个长度不超过 $10^6$ 的字符串。",
        "合法输出 `Yes`，否则输出 `No`。",
        &[("(()())", "Yes"), ("())(", "No")],
        &[("(()())", "Yes"), ("())(", "No"), ("()[]{}", "No")],
    )
    .await?;

    seed_problem(
        pool,
        P1006_ID,
        "A1006",
        "并查集基础",
        3,
        &["并查集", "图论"],
        "维护 $n$ 个元素的集合，支持合并两个集合以及查询两个元素是否属于同一集合。",
        "第一行 $n,m$。接下来 $m$ 行，每行 `1 x y` 表示合并，`2 x y` 表示查询。",
        "对每个查询操作输出一行 `Yes` 或 `No`。",
        &[(
            "5 6\n1 1 2\n2 1 2\n1 3 4\n2 2 3\n1 2 3\n2 4 5",
            "Yes\nNo\nNo",
        )],
        &[
            (
                "5 6\n1 1 2\n2 1 2\n1 3 4\n2 2 3\n1 2 3\n2 4 5",
                "Yes\nNo\nNo",
            ),
            ("3 3\n1 1 3\n2 1 3\n2 1 2", "Yes\nNo"),
        ],
    )
    .await?;

    seed_problem(
        pool,
        P1007_ID,
        "A1007",
        "字符串出现次数",
        5,
        &["字符串", "哈希"],
        "给定文本 $T$ 和模式串 $P$，求 $P$ 在 $T$ 中作为连续子串出现的次数。",
        "第一行文本 $T$，第二行模式串 $P$。",
        "输出一个整数表示答案。",
        &[("abababa\naba", "3")],
        &[("abababa\naba", "3"), ("aaaaa\naa", "4")],
    )
    .await?;

    seed_problem(
        pool,
        P1008_ID,
        "A1008",
        "稳定排序",
        1,
        &["排序", "结构体"],
        "给定 $n$ 名同学的成绩，请按成绩从高到低排序；成绩相同时保持输入顺序。",
        "第一行整数 $n$。接下来 $n$ 行每行一个名字和一个整数成绩。",
        "按题目要求顺序输出名字与成绩。",
        &[(
            "3\nAlice 90\nBob 95\nCarol 90",
            "Bob 95\nAlice 90\nCarol 90",
        )],
        &[(
            "3\nAlice 90\nBob 95\nCarol 90",
            "Bob 95\nAlice 90\nCarol 90",
        )],
    )
    .await?;

    sqlx::query(
        r#"
        INSERT INTO contests (id, slug, title, kind, status, starts_at, ends_at, description_md, participant_count)
        VALUES
          ($1, 'welcome-round', 'OpenLuogu 新手赛', 'oi', 'upcoming', now() + interval '2 days', now() + interval '2 days 3 hours', '面向新用户的入门比赛。', 128),
          ($2, 'weekly-01', '算法周赛 #1', 'acm', 'ended', now() - interval '4 days', now() - interval '4 days 2 hours', '经典算法题目。', 256),
          ($3, 'weekly-02', '算法周赛 #2 · 动态规划专场', 'oi', 'upcoming', now() + interval '8 days', now() + interval '8 days 3 hours', '覆盖线性动态规划与背包模型。', 86),
          ($4, 'spring-cup', 'OpenLuogu 春季邀请赛', 'acm', 'upcoming', now() + interval '15 days', now() + interval '15 days 5 hours', '面向高校与社区选手的团队赛。', 312),
          ($5, 'newbie-03', '入门赛 #3', 'oi', 'running', now() - interval '30 minutes', now() + interval '2 hours 30 minutes', '从输入输出到基础排序，适合第一次参赛。', 173),
          ($6, 'graph-round', '图论专题公开赛', 'oi', 'ended', now() - interval '12 days', now() - interval '12 days 4 hours', '最短路、生成树与连通性问题。', 445)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO discussions (id, title, body_md, category, author_id, reply_count, view_count, pinned)
        VALUES
          ($1, '新版本开放测试', '欢迎体验 OpenLuogu 首个可运行版本，遇到问题请在本帖回复。', '公告', $3, 12, 503, true),
          ($2, '如何准备算法竞赛？', '分享你的训练计划与常用资源。', '学习交流', $3, 8, 287, false),
          ($4, '动态规划入门应该按什么顺序练习？', '刚学完背包，希望得到一条循序渐进的练习路线。', '题目求助', $3, 15, 632, false),
          ($5, 'OpenLuogu 社区规范（草案）', '请围绕算法学习、产品反馈和社区协作展开讨论。', '公告', $3, 4, 957, true),
          ($6, '分享一套自己的比赛检查清单', '从读题、数据范围、边界情况到文件与编译选项。', '学习交流', $3, 21, 804, false),
          ($7, '判题结果显示 WA，但本地样例通过怎么办？', '建议先检查行末空格、输出提示语与多测清空。', '题目求助', $3, 11, 446, false)
        ON CONFLICT (id) DO NOTHING
        "#,
    )
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2000))
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2001))
    .bind(ADMIN_ID)
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2002))
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2003))
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2004))
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2005))
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO articles (id, slug, title, summary, body_md, category, author_id, reaction_count)
        VALUES
          ($1, 'two-pointers', '双指针入门：从有序数组到滑动窗口', '用两个移动边界解决一类高频问题。', '## 双指针\n\n双指针通过维护两个位置降低枚举复杂度。', '算法', $2, 64),
          ($3, 'binary-search-boundaries', '二分答案的边界写法', '统一处理左闭右开区间和循环不变量。', '## 循环不变量\n\n先明确答案所在区间，再编写更新规则。', '算法', $2, 45),
          ($4, 'judge-safety', '在线判题系统如何隔离用户代码', '从 Linux namespace 到资源限制的工程实践。', '## 隔离原则\n\n最小权限、独立目录、禁止网络和资源上限。', '开发', $2, 88),
          ($5, 'contest-routine', '一场算法比赛前，我会检查什么', '整理模板、读题顺序、时间预算与最后十分钟。', '## 赛前检查\n\n确认编译器、文件保存位置和账号登录状态。', '经验', $2, 39),
          ($6, 'openluogu-design-notes', '为什么自托管 OJ 需要清晰的前后端边界', 'Node.js 负责呈现，Rust 负责业务与判题协议。', '## 边界\n\n浏览器不直接访问数据库，所有写操作经过 API。', '开发', $2, 73)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(ADMIN_ID)
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO trainings (id, slug, title, description_md, difficulty, problem_count, progress_percent)
        VALUES
          ($1, 'intro-path', '算法入门 30 题', '从输入输出、循环和数组开始，逐步进入基础算法。', 1, 30, 0),
          ($2, 'binary-search-path', '二分查找与答案二分', '用十二道分层练习掌握边界与单调性。', 2, 12, 0),
          ($3, 'graph-path', '图论核心模型', '最短路、生成树、拓扑排序与连通性。', 5, 24, 0),
          ($4, 'dp-path', '动态规划循序渐进', '从记忆化搜索到线性、区间与树形动态规划。', 4, 36, 0)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO courses (id, slug, title, summary, teacher_name, difficulty, lesson_count, access_mode)
        VALUES
          ($1, 'cpp-foundation', 'C++ 算法基础', '从语法到常用数据结构，适合零基础学习者。', 'OpenLuogu 教研组', 1, 18, 'free'),
          ($2, 'algorithm-foundation', '算法基础训练营', '枚举、排序、二分、递归与基础动态规划。', 'OpenLuogu 教研组', 2, 24, 'free'),
          ($3, 'graph-topic', '图论专题课', '从图的表示到最短路与生成树，配套专项题单。', 'OpenLuogu 教研组', 5, 16, 'login'),
          ($4, 'contest-sprint', '竞赛冲刺计划', '高频模型复盘、比赛策略与限时模拟。', 'OpenLuogu 教研组', 6, 20, 'invite')
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO help_articles (id, slug, title, category, body_md)
        VALUES
          ($1, 'submit-code', '如何提交代码', '评测', '在题目详情页选择语言，填写代码后点击提交。'),
          ($2, 'judge-result', '评测状态说明', '评测', 'AC 表示通过，WA 表示答案错误，TLE 表示超时。'),
          ($3, 'create-account', '注册与登录', '账号', '创建 OpenLuogu 账户并安全登录。'),
          ($4, 'contest-rules', '比赛报名与赛制', '比赛', '了解 OI、IOI 与 ICPC 赛制。'),
          ($5, 'class-enroll', '如何报名网校课程', '网校', '选择课程、确认权益并开始学习。'),
          ($6, 'community-rules', '社区规范', '社区', '尊重他人，围绕算法与产品进行建设性交流。'),
          ($7, 'language-support', '语言环境与编译选项', '评测', 'C、C++、Rust、Go、Python、Java 等语言矩阵。'),
          ($8, 'report-problem', '反馈题目或评测问题', '评测', '通过工单提供题目编号、提交记录和复现信息。')
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn seed_problem(
    pool: &PgPool,
    id: Uuid,
    slug: &str,
    title: &str,
    difficulty: i16,
    tags: &[&str],
    statement: &str,
    input: &str,
    output: &str,
    samples: &[(&str, &str)],
    cases: &[(&str, &str)],
) -> anyhow::Result<()> {
    let inserted = sqlx::query(
        r#"
        INSERT INTO problems
          (id, slug, title, difficulty, statement_md, input_md, output_md, tags, author_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(id)
    .bind(slug)
    .bind(title)
    .bind(difficulty)
    .bind(statement)
    .bind(input)
    .bind(output)
    .bind(tags.iter().map(|tag| tag.to_string()).collect::<Vec<_>>())
    .bind(ADMIN_ID)
    .execute(pool)
    .await?;

    if inserted.rows_affected() == 0 {
        return Ok(());
    }

    for (index, (sample_input, sample_output)) in samples.iter().enumerate() {
        sqlx::query(
            "INSERT INTO problem_samples (id, problem_id, ordinal, input, output) VALUES ($1, $2, $3, $4, $5)",
        )
        .bind(Uuid::now_v7())
        .bind(id)
        .bind((index + 1) as i32)
        .bind(*sample_input)
        .bind(*sample_output)
        .execute(pool)
        .await?;
    }

    for (index, (case_input, case_output)) in cases.iter().enumerate() {
        let base_points = 100 / cases.len() as i32;
        let points = base_points + i32::from(index < (100 % cases.len()));
        sqlx::query(
            "INSERT INTO problem_test_cases (id, problem_id, ordinal, input, expected_output, points) VALUES ($1, $2, $3, $4, $5, $6)",
        )
        .bind(Uuid::now_v7())
        .bind(id)
        .bind((index + 1) as i32)
        .bind(*case_input)
        .bind(*case_output)
        .bind(points)
        .execute(pool)
        .await?;
    }

    Ok(())
}
