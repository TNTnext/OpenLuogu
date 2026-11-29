export type User = {
  id: string;
  handle: string;
  displayName: string;
  role: string;
  avatarUrl?: string | null;
};

export type ProblemSummary = {
  id: string;
  slug: string;
  title: string;
  difficulty: number;
  tags: string[];
  status: string;
  acceptanceRate: number | null;
};

export type SampleCase = {
  input: string;
  output: string;
  explanationMd: string;
};

export type ProblemDetail = ProblemSummary & {
  statementMd: string;
  inputMd: string;
  outputMd: string;
  hintMd: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  samples: SampleCase[];
  accepted: boolean;
  attempted: boolean;
};

export type Submission = {
  id: string;
  problemSlug: string;
  problemTitle: string;
  language: string;
  status: string;
  score: number;
  createdAt: string;
  finishedAt?: string | null;
};

export type SubmissionDetail = Submission & {
  compileOutput: string;
  sourceCode: string | null;
  cases: Array<{
    ordinal: number;
    status: string;
    timeMs: number;
    memoryKb: number;
    points: number;
    outputExcerpt: string;
  }>;
};

export type Contest = {
  id: string;
  slug: string;
  title: string;
  kind: string;
  status: string;
  startsAt: string;
  endsAt: string;
  participantCount: number;
};

export type ContestDetail = Contest & {
  descriptionMd: string;
};

export type Discussion = {
  id: string;
  title: string;
  category: string;
  replyCount: number;
  viewCount: number;
  pinned: boolean;
  createdAt: string;
};

export type DiscussionDetail = Discussion & {
  bodyMd: string;
  author: {
    handle: string;
    displayName?: string | null;
  } | null;
};

export type Article = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  reactionCount: number;
  publishedAt: string;
};

export type ArticleDetail = Article & {
  bodyMd: string;
  author: {
    handle: string;
    displayName?: string | null;
  } | null;
};

export type Training = {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: number;
  problemCount: number;
  progressPercent: number;
};

export type TrainingDetail = Training;

export type Course = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  teacherName: string;
  difficulty: number;
  lessonCount: number;
  accessMode: string;
};

export type CourseDetail = Course & {
  coverUrl: string | null;
};

export type HelpArticle = {
  id: string;
  slug: string;
  title: string;
  category: string;
  updatedAt: string;
};

export type HelpArticleDetail = HelpArticle & {
  bodyMd: string;
};

export type AdminStats = {
  users: number;
  problems: number;
  submissions: number;
  queued: number;
};

export type AdminUser = {
  id: string;
  handle: string;
  displayName: string;
  email: string | null;
  role: string;
  status: string;
  createdAt: string;
};

export type ListResponse<T> = {
  items: T[];
  nextCursor?: string | null;
};
