import { useState } from "react";
import "./App.css";

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement("canvas");

        const maxWidth = 1200;
        const scale = Math.min(1, maxWidth / img.width);

        canvas.width = Math.floor(img.width * scale);
        canvas.height = Math.floor(img.height * scale);

        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.85);

        resolve(jpegDataUrl);
      };

      img.onerror = () => {
        reject(new Error("画像を読み込めませんでした。jpg/pngで試してください。"));
      };

      img.src = reader.result;
    };

    reader.onerror = () => {
      reject(new Error("画像ファイルの読み込みに失敗しました。"));
    };

    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [isGrading, setIsGrading] = useState(false);
  const [subject, setSubject] = useState("English");
  const [testType, setTestType] = useState("Essay");
  const [strictness, setStrictness] = useState("Normal");
  const [mainFocus, setMainFocus] = useState("Accuracy");
  const [result, setResult] = useState(null);

  function handleImageUpload(event) {
    const file = event.target.files[0];

    if (!file) return;

    setImageFile(file);

    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);
    setResult(null);
  }

 async function handleGrade() {
  if (!imageFile) {
    alert("先に答案画像をアップロードしてね");
    return;
  }

  setIsGrading(true);
  setResult(null);

  try {
    const imageDataUrl = await fileToDataUrl(imageFile);

    const response = await fetch("/api/grade", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        imageDataUrl,
        subject,
        testType,
        strictness,
        mainFocus,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("API error:", data);
      throw new Error(data.details || data.error || "採点に失敗しました");
    }

    setResult(data);
  } catch (error) {
    console.error(error);
    alert("AI採点でエラーが出ました: " + error.message);
  } finally {
    setIsGrading(false);
  }
}

  return (
    <div className="app">
      <header className="hero">
        <p className="logo">AnswerLoop</p>
        <h1>答案画像をAIが採点</h1>
        <p className="subtitle">
          画像をアップロードして、科目・テスト形式・採点強度を選ぶだけ。
        </p>
      </header>

      <main className="layout">
        <section className="card">
          <h2>1. 答案画像</h2>

          <label className="uploadBox">
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
            />
            <span>画像を選ぶ</span>
          </label>

          {imagePreview && (
            <div className="imageWrap">
              <img src={imagePreview} alt="Uploaded answer" />
            </div>
          )}
        </section>

        <section className="card">
          <h2>2. 採点設定</h2>

          <label>
            科目
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option>English</option>
              <option>Math</option>
              <option>History</option>
              <option>Geography</option>
              <option>Other</option>
            </select>
          </label>

          <label>
            テスト形式
            <select value={testType} onChange={(e) => setTestType(e.target.value)}>
              <option>Essay</option>
              <option>Short Answer</option>
              <option>Calculation</option>
              <option>IELTS</option>
              <option>A-Level</option>
            </select>
          </label>

          <label>
            採点強度
            <select
              value={strictness}
              onChange={(e) => setStrictness(e.target.value)}
            >
              <option>Easy</option>
              <option>Normal</option>
              <option>Strict</option>
            </select>
          </label>

          <label>
            Main Focus
            <select
              value={mainFocus}
              onChange={(e) => setMainFocus(e.target.value)}
            >
              <option>Accuracy</option>
              <option>Structure</option>
              <option>Vocabulary</option>
              <option>Method</option>
              <option>Exam Technique</option>
            </select>
          </label>

          <button className="gradeButton" onClick={handleGrade} disabled={isGrading}>
            {isGrading ? "採点中..." : "採点する"}
          </button>
        </section>

        {result && (
          <section className="resultCard">
            <div className="scoreRow">
              <div>
                <p className="smallLabel">Score</p>
                <h2>
                  {result.score}/{result.maxScore}
                </h2>
              </div>

              <div>
                <p className="smallLabel">Level</p>
                <h2>{result.level}</h2>
              </div>
            </div>

            <p className="summary">{result.summary}</p>

            {result.rubricScores && (
              <div className="resultBlock">
                <h3>Rubric Scores</h3>

                {Object.entries(result.rubricScores).map(([key, value]) => (
                  <div className="barRow" key={key}>
                    <div className="barLabel">
                      <span>{key}</span>
                      <strong>{value}</strong>
                    </div>

                    <div className="barTrack">
                      <div
                        className="barFill"
                        style={{ width: `${(Number(value) / 9) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="resultBlock">
              <h3>良い点</h3>
              {result.goodPoints.map((point, index) => (
                <p key={index}>✅ {point}</p>
              ))}
            </div>

            <div className="resultBlock">
              <h3>ミス・改善点</h3>
              {result.mistakes.map((mistake, index) => (
                <div className="mistakeBox" key={index}>
                  <h4>
                    {index + 1}. {mistake.title}
                  </h4>
                  <p>{mistake.explanation}</p>
                  <p className="suggestion">→ {mistake.suggestion}</p>
                </div>
              ))}
            </div>

            <div className="resultBlock">
              <h3>次回のFocus</h3>
              {result.nextFocus.map((focus, index) => (
                <p key={index}>🎯 {focus}</p>
              ))}
            </div>

            <div className="retryBox">
              <h3>もう一回解く時</h3>
              <p>{result.retryPrompt}</p>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}