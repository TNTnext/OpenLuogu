use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProblemSummary {
    pub id: String,
    pub slug: String,
    pub title: String,
    pub difficulty: i16,
    pub tags: Vec<String>,
    pub status: String,
    pub acceptance_rate: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SampleCase {
    pub input: String,
    pub output: String,
    pub explanation_md: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProblemDetail {
    pub id: String,
    pub slug: String,
    pub title: String,
    pub difficulty: i16,
    pub tags: Vec<String>,
    pub statement_md: String,
    pub input_md: String,
    pub output_md: String,
    pub hint_md: String,
    pub time_limit_ms: i32,
    pub memory_limit_mb: i32,
    pub submission_count: i64,
    pub accepted_count: i64,
    pub samples: Vec<SampleCase>,
    pub accepted: bool,
    pub attempted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmissionDto {
    pub id: String,
    pub problem_slug: String,
    pub problem_title: String,
    pub language: String,
    pub status: String,
    pub score: i32,
    pub created_at: String,
    pub finished_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserDto {
    pub id: String,
    pub handle: String,
    pub display_name: String,
    pub role: String,
    pub avatar_url: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Language {
    C11,
    Cpp17,
    Cpp20,
    Rust,
    Go,
    Java17,
    Java21,
    Python312,
    PyPy3,
    Node20,
    Node22,
}

impl Language {
    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "c11" => Some(Self::C11),
            "cpp17" => Some(Self::Cpp17),
            "cpp20" => Some(Self::Cpp20),
            "rust" => Some(Self::Rust),
            "go" => Some(Self::Go),
            "java17" => Some(Self::Java17),
            "java21" => Some(Self::Java21),
            "python312" => Some(Self::Python312),
            "pypy3" => Some(Self::PyPy3),
            "node20" => Some(Self::Node20),
            "node22" => Some(Self::Node22),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::C11 => "c11",
            Self::Cpp17 => "cpp17",
            Self::Cpp20 => "cpp20",
            Self::Rust => "rust",
            Self::Go => "go",
            Self::Java17 => "java17",
            Self::Java21 => "java21",
            Self::Python312 => "python312",
            Self::PyPy3 => "pypy3",
            Self::Node20 => "node20",
            Self::Node22 => "node22",
        }
    }
}

pub const SUPPORTED_LANGUAGES: &[(&str, &str)] = &[
    ("c11", "C11"),
    ("cpp17", "C++17"),
    ("cpp20", "C++20"),
    ("rust", "Rust"),
    ("go", "Go"),
    ("java17", "Java 17"),
    ("java21", "Java 21"),
    ("python312", "Python 3.12"),
    ("pypy3", "PyPy3"),
    ("node20", "Node.js 20"),
    ("node22", "Node.js 22"),
];
