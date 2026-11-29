"use client";

import { useState } from "react";

const templates: Record<string, string> = {
  cpp17: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    long long a, b;
    cin >> a >> b;
    cout << a + b << '\\n';
    return 0;
}
`,
  c11: `#include <stdio.h>

int main(void) {
    long long a, b;
    scanf("%lld%lld", &a, &b);
    printf("%lld\\n", a + b);
    return 0;
}
`,
  rust: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let mut values = input.split_whitespace();
    let a: i64 = values.next().unwrap().parse().unwrap();
    let b: i64 = values.next().unwrap().parse().unwrap();
    println!("{}", a + b);
}
`,
  python312: `a, b = map(int, input().split())
print(a + b)
`,
  node22: `const data = require("fs").readFileSync(0, "utf8");
const [a, b] = data.trim().split(/\\s+/).map(Number);
console.log(a + b);
`,
  java21: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        Scanner scanner = new Scanner(System.in);
        long a = scanner.nextLong();
        long b = scanner.nextLong();
        System.out.println(a + b);
    }
}
`,
};

export function CodeEditor({
  name = "sourceCode",
  initialLanguage = "cpp17",
}: {
  name?: string;
  initialLanguage?: string;
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [source, setSource] = useState(templates[initialLanguage] ?? "");

  return (
    <div className="ol-code-editor">
      <div className="ol-editor-toolbar">
        <label>
          语言
          <select
            name="language"
            value={language}
            onChange={(event) => {
              const next = event.target.value;
              setLanguage(next);
              setSource(templates[next] ?? "");
            }}
          >
            <option value="c11">C11</option>
            <option value="cpp17">C++17</option>
            <option value="cpp20">C++20</option>
            <option value="rust">Rust</option>
            <option value="go">Go</option>
            <option value="java21">Java 21</option>
            <option value="python312">Python 3.12</option>
            <option value="node22">Node.js 22</option>
          </select>
        </label>
        <span>UTF-8</span>
      </div>
      <textarea
        aria-label="源代码"
        name={name}
        spellCheck={false}
        value={source}
        onChange={(event) => setSource(event.target.value)}
      />
    </div>
  );
}
