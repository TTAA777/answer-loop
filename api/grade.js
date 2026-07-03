import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config({ path: ".env.local" });

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "POST only",
    });
  }

  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "OPENAI_API_KEY is missing",
        details: ".env.local に OPENAI_API_KEY が入っていません",
      });
    }

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "OPENAI_API_KEY is missing",
        details: ".env.local が読めていません",
      });
    }

    const client = new OpenAI({
      apiKey,
    });

    const {
      imageDataUrl,
      subject = "Other",
      testType = "Other",
      strictness = "Normal",
      mainFocus = "Accuracy",
    } = req.body || {};

    if (!imageDataUrl) {
      return res.status(400).json({
        error: "No imageDataUrl",
        details: "画像データがAPIに届いていません",
      });
    }

    if (!imageDataUrl.startsWith("data:image/")) {
      return res.status(400).json({
        error: "Invalid image format",
        details: "画像がBase64のimage形式になっていません。jpg/pngの画像で試してください。",
      });
    }

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "あなたは優秀な試験採点者です。必ずJSONだけを返してください。Markdownは使わないでください。",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `
この答案画像を採点してください。

設定:
- 科目: ${subject}
- テスト形式: ${testType}
- 採点強度: ${strictness}
- Main Focus: ${mainFocus}

採点ルール:
- 必ず日本語で返す
- score は 0〜100
- maxScore は 100
- Strictなら厳しめ、Easyなら少し優しめ
- Mathなら、式・計算・方法・答えを重視
- Historyなら、argument, evidence, explanation, exam technique を重視
- Geographyなら、case study, explanation, evaluation, keywords を重視
- English/IELTSなら、task response, coherence, vocabulary, grammar を重視
- 画像が読みにくい場合は、そのことをsummaryやmistakesに入れる
For English:
- Do NOT judge CEFR only by the number of mistakes.
- CEFR should be estimated from vocabulary range, grammar complexity, sentence variety, naturalness, and communicative control.
- Accuracy should be evaluated separately.
- A student can have few mistakes but still be low CEFR if vocabulary and grammar are simple.
- A student can have some mistakes but higher CEFR if vocabulary and grammar structures are ambitious and mostly controlled.

For IELTS:
- Return IELTS band scores for:
  - Task Response
  - Coherence and Cohesion
  - Lexical Resource
  - Grammatical Range and Accuracy
  - Overall
- Use 0.5 band steps.

必ずこのJSON形式だけで返してください:

{
  "score": 72,
  "maxScore": 100,
  "level": "CEFR B1+",
  "levelType": "CEFR",
  "levelReason": "語彙はB1〜B2寄りだが、文法構造はまだ単純。",
  "vocabularyLevel": "B1-B2",
  "grammarLevel": "B1",
  "accuracyLevel": "B1+",
  "rubricScores": {
    "taskResponse": 6,
    "coherence": 6.5,
    "lexicalResource": 6,
    "grammar": 5.5,
    "overall": 6
  },
  "summary": "全体の短い評価",
  "goodPoints": [
    "良い点1",
    "良い点2"
  ],
  "mistakes": [
    {
      "title": "ミスのタイトル",
      "explanation": "なぜ問題か",
      "suggestion": "どう直すか"
    }
  ],
  "nextFocus": [
    "次回意識すること1",
    "次回意識すること2"
  ],
  "retryPrompt": "同じ問題をもう一回解く時の注意"
}
              `,
            },
            {
              type: "image_url",
              image_url: {
                url: imageDataUrl,
              },
            },
          ],
        },
      ],
      response_format: {
        type: "json_object",
      },
    });

    const text = completion.choices[0].message.content;
    const result = JSON.parse(text);

    return res.status(200).json(result);
  } catch (error) {
    console.error("AI grading failed:", error);

    return res.status(500).json({
      error: "AI grading failed",
      details: error.message,
    });
  }
}