import React, { useState, useEffect, useRef } from "react";
import { AlertTriangle, Activity, Mouse, Keyboard, Clock } from "lucide-react";

interface Alert {
  type: "critical" | "high" | "medium";
  msg: string;
}

interface Metrics {
  avgTypingSpeed: number;
  mouseMovements: number;
  pasteEvents: number;
  suspiciousPatterns: number;
  totalKeystrokes: number;
}

interface MousePosition {
  x: number;
  y: number;
  time: number;
}

interface InputPattern {
  interval: number;
  key: string;
  timestamp: number;
}

interface BehaviorData {
  keyTimestamps: number[];
  mousePositions: MousePosition[];
  pasteCount: number;
  rapidTypingBursts: number;
  lastKeyTime: number;
  typingSpeeds: number[];
  inactivityPeriods: number[];
  lastActivityTime: number;
  elementFocusChanges: number[];
  inputPatterns: InputPattern[];
  textLength: number; // NEW
  lastTextLength: number; // NEW
  suddenJumps: number; // NEW
}

interface ThreatLevel {
  color: string;
  text: string;
}

const BehaviorDetector: React.FC = () => {
  const [code, setCode] = useState<string>("");
  const [suspicionScore, setSuspicionScore] = useState<number>(0);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({
    avgTypingSpeed: 0,
    mouseMovements: 0,
    pasteEvents: 0,
    suspiciousPatterns: 0,
    totalKeystrokes: 0,
  });

  const [showMetrics, setShowMetrics] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);

  const behaviorData = useRef<BehaviorData>({
    keyTimestamps: [],
    mousePositions: [],
    pasteCount: 0,
    rapidTypingBursts: 0,
    lastKeyTime: 0,
    typingSpeeds: [],
    inactivityPeriods: [],
    lastActivityTime: Date.now(),
    elementFocusChanges: [],
    inputPatterns: [],
    textLength: 0, // NEW
    lastTextLength: 0, // NEW
    suddenJumps: 0, // NEW
  });

  // Core detection logic
  const analyzeBehavior = (): void => {
    const data = behaviorData.current;
    let score = 0;
    const newAlerts: Alert[] = [];

    // 0. CRITICAL: Detect text appearing without keystrokes (BrowserOS signature)
    if (data.textLength > 50 && data.keyTimestamps.length === 0) {
      score += 100;
      newAlerts.push({
        type: "critical",
        msg: "TEXT APPEARED WITHOUT KEYSTROKES - Definitive automation detected!",
      });
    }

    // Detect sudden large text jumps with minimal keystrokes
    if (data.suddenJumps > 0) {
      score += 50;
      newAlerts.push({
        type: "critical",
        msg: `${data.suddenJumps} sudden text jump(s) detected - AI typing simulation`,
      });
    }

    // 1. Typing Speed Analysis
    if (data.typingSpeeds.length > 10) {
      const avgSpeed =
        data.typingSpeeds.reduce((a, b) => a + b, 0) / data.typingSpeeds.length;
      const variance =
        data.typingSpeeds.reduce(
          (sum, speed) => sum + Math.pow(speed - avgSpeed, 2),
          0
        ) / data.typingSpeeds.length;

      // 0ms typing speed is instant giveaway - NEW CHECK
      if (avgSpeed === 0 || avgSpeed < 5) {
        score += 100;
        newAlerts.push({
          type: "critical",
          msg: "0ms typing speed - AUTOMATED INPUT CONFIRMED",
        });
      }
      // Extremely consistent typing (low variance) suggests automation
      else if (variance < 10 && avgSpeed < 50) {
        score += 30;
        newAlerts.push({
          type: "high",
          msg: "Unnaturally consistent typing speed detected",
        });
      }

      if (avgSpeed < 30 && data.typingSpeeds.length > 20) {
        score += 40;
        newAlerts.push({
          type: "critical",
          msg: "Superhuman typing speed detected (likely automation)",
        });
      }

      setMetrics((prev) => ({ ...prev, avgTypingSpeed: Math.round(avgSpeed) }));
    }

    // 2. Paste Detection
    if (data.pasteCount > 0) {
      score += data.pasteCount * 15;
      newAlerts.push({
        type: "medium",
        msg: `${data.pasteCount} paste event(s) detected - common in AI browser automation`,
      });
    }

    // 3. Mouse Movement Analysis
    if (data.mousePositions.length < 5 && data.keyTimestamps.length > 50) {
      score += 25;
      newAlerts.push({
        type: "high",
        msg: "Minimal mouse movement with extensive typing",
      });
    }

    // 4. Rapid Typing Bursts
    if (data.rapidTypingBursts > 3) {
      score += 20;
      newAlerts.push({
        type: "medium",
        msg: "Multiple rapid typing bursts detected",
      });
    }

    // 5. No Natural Pauses
    const longSequences = data.keyTimestamps.filter((time, i, arr) => {
      if (i === 0) return false;
      return time - arr[i - 1] < 100; // Less than 100ms between keys
    });

    if (longSequences.length > 30) {
      score += 20;
      newAlerts.push({
        type: "medium",
        msg: "Extended typing without natural pauses",
      });
    }

    // 6. Input Pattern Analysis - Detecting PyAutoGUI-like behavior
    if (data.inputPatterns.length > 0) {
      const recentPatterns = data.inputPatterns.slice(-20);
      const avgInterval =
        recentPatterns.reduce((sum, p) => sum + p.interval, 0) /
        recentPatterns.length;

      // PyAutoGUI often has very regular intervals
      if (avgInterval < 50 && recentPatterns.length > 15) {
        const intervalVariance =
          recentPatterns.reduce(
            (sum, p) => sum + Math.pow(p.interval - avgInterval, 2),
            0
          ) / recentPatterns.length;

        if (intervalVariance < 5) {
          score += 35;
          newAlerts.push({
            type: "critical",
            msg: "Robotic input pattern detected (PyAutoGUI-like)",
          });
        }
      }
    }

    setSuspicionScore(Math.min(score, 100));
    setAlerts(newAlerts);

    setMetrics((prev) => ({
      ...prev,
      mouseMovements: data.mousePositions.length,
      pasteEvents: data.pasteCount,
      suspiciousPatterns: newAlerts.length,
      totalKeystrokes: data.keyTimestamps.length,
    }));
  };

  // Handle keyboard input
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    const now = Date.now();
    const data = behaviorData.current;

    // Track timing
    if (data.lastKeyTime > 0) {
      const interval = now - data.lastKeyTime;
      data.typingSpeeds.push(interval);
      data.inputPatterns.push({ interval, key: e.key, timestamp: now });

      // Keep only recent data
      if (data.typingSpeeds.length > 100) data.typingSpeeds.shift();
      if (data.inputPatterns.length > 100) data.inputPatterns.shift();

      // Detect rapid bursts (< 50ms between keys for 5+ consecutive keys)
      if (interval < 50) {
        const recentFast = data.typingSpeeds.slice(-5).filter((s) => s < 50);
        if (recentFast.length === 5) {
          data.rapidTypingBursts++;
        }
      }
    }

    data.lastKeyTime = now;
    data.keyTimestamps.push(now);
    data.lastActivityTime = now;

    if (data.keyTimestamps.length > 200) data.keyTimestamps.shift();
  };

  // Handle paste events
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>): void => {
    behaviorData.current.pasteCount++;

    // Log paste for analysis
    const pastedText = e.clipboardData.getData("text");
    if (pastedText.length > 20) {
      setAlerts((prev) => [
        ...prev,
        {
          type: "high",
          msg: `Large paste detected (${pastedText.length} chars) - typical of AI browser automation`,
        },
      ]);
    }
  };

  // Track mouse movement
  const handleMouseMove = (e: React.MouseEvent<HTMLTextAreaElement>): void => {
    const data = behaviorData.current;
    const now = Date.now();

    data.mousePositions.push({ x: e.clientX, y: e.clientY, time: now });
    data.lastActivityTime = now;

    if (data.mousePositions.length > 100) data.mousePositions.shift();
  };

  // Analyze periodically
  useEffect(() => {
    const interval = setInterval(() => {
      analyzeBehavior();
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  // Monitor inactivity
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const timeSinceActivity = now - behaviorData.current.lastActivityTime;

      if (
        timeSinceActivity > 5000 &&
        behaviorData.current.keyTimestamps.length > 0
      ) {
        behaviorData.current.inactivityPeriods.push(timeSinceActivity);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const getThreatLevel = (): ThreatLevel => {
    if (suspicionScore > 70)
      return { color: "red", text: "CRITICAL - Likely Automated" };
    if (suspicionScore > 40)
      return { color: "orange", text: "HIGH - Suspicious Behavior" };
    if (suspicionScore > 20)
      return { color: "yellow", text: "MEDIUM - Monitoring" };
    return { color: "green", text: "LOW - Normal Behavior" };
  };

  const threat = getThreatLevel();

  const handleSubmit = () => {
    setSubmitted(true);
    console.log("Submit");
    console.log(code);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        {/* <div className="bg-white rounded-lg shadow-md p-6">
          <h1 className="text-2xl font-bold text-gray-800 mb-2">
            Student Behavior Detection System
          </h1>
          <p className="text-gray-600">
            Anti-cheating utility for detecting AI browsers and automation tools
          </p>
        </div> */}

        {/* Threat Level Display */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-800">
              Coding Assessment
            </h2>
            {showMetrics && (
              <div
                className={`px-4 py-2 rounded-full text-white font-semibold bg-${threat.color}-500`}
                style={{ backgroundColor: threat.color }}
              >
                {threat.text}
              </div>
            )}
          </div>

          <div className="mb-4">
            <div className="flex justify-between mb-2">
              <span className="text-sm font-medium">Assessment Score</span>
              <span className="text-sm font-medium">{suspicionScore}/100</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-4">
              <div
                className="h-4 rounded-full transition-all duration-500"
                style={{
                  width: `${suspicionScore}%`,
                  backgroundColor: threat.color,
                }}
              />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-md p-6">
          You are given a 2D integer array intervals where intervals[i] =
          [starti, endi] represents all the integers from starti to endi
          inclusively. A containing set is an array nums where each interval
          from intervals has at least two integers in nums. <br /> <br /> For
          example, if intervals = [[1,3], [3,7], [8,9]], then [1,2,4,7,8,9] and
          [2,3,4,8,9] are containing sets. Return the minimum possible size of a
          containing set.
          <br /> <br /> Example 1: Input: intervals = [[1,3],[3,7],[8,9]]
          Output: 5 Explanation: let nums = [2, 3, 4, 8, 9]. It can be shown
          that there cannot be any containing array of size 4.
          <br />
          <br /> Example 2: Input: intervals = [[1,3],[1,4],[2,5],[3,5]] Output:
          3 Explanation: let nums = [2, 3, 4]. It can be shown that there cannot
          be any containing array of size 2.
        </div>

        {/* Metrics Dashboard */}
        <button
          onClick={() => {
            submitted && setShowMetrics(!showMetrics);
          }}
          className="bg-blue-500 text-white px-4 py-2 rounded-md"
        >
          Show Metrics
        </button>
        {showMetrics && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center mb-2">
                <Keyboard className="w-5 h-5 text-blue-500 mr-2" />
                <span className="text-sm text-gray-600">Avg Typing Speed</span>
              </div>
              <div className="text-2xl font-bold">
                {metrics.avgTypingSpeed}ms
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center mb-2">
                <Mouse className="w-5 h-5 text-green-500 mr-2" />
                <span className="text-sm text-gray-600">Mouse Movements</span>
              </div>
              <div className="text-2xl font-bold">{metrics.mouseMovements}</div>
            </div>

            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center mb-2">
                <Activity className="w-5 h-5 text-orange-500 mr-2" />
                <span className="text-sm text-gray-600">Paste Events</span>
              </div>
              <div className="text-2xl font-bold">{metrics.pasteEvents}</div>
            </div>

            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center mb-2">
                <Clock className="w-5 h-5 text-purple-500 mr-2" />
                <span className="text-sm text-gray-600">Total Keystrokes</span>
              </div>
              <div className="text-2xl font-bold">
                {metrics.totalKeystrokes}
              </div>
            </div>
          </div>
        )}

        {/* Alerts */}
        {showMetrics && alerts.length > 0 && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center">
              <AlertTriangle className="w-5 h-5 mr-2 text-red-500" />
              Detected Anomalies
            </h3>
            <div className="space-y-2">
              {alerts.map((alert, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded border-l-4 ${
                    alert.type === "critical"
                      ? "bg-red-50 border-red-500"
                      : alert.type === "high"
                      ? "bg-orange-50 border-orange-500"
                      : "bg-yellow-50 border-yellow-500"
                  }`}
                >
                  <span className="text-sm font-medium">{alert.msg}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Test Area */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold mb-4">
            Test Area - Start Typing Code
          </h3>
          <textarea
            id="code-textarea"
            value={code}
            onChange={(e) => {
              const newValue = e.target.value;
              const data = behaviorData.current;

              // Track text length changes
              const lengthDiff = newValue.length - data.lastTextLength;

              // Detect sudden jumps (>10 chars added with <3 keystrokes)
              if (lengthDiff > 10 && data.keyTimestamps.length < 3) {
                data.suddenJumps++;
              }

              data.textLength = newValue.length;
              data.lastTextLength = newValue.length;

              setCode(newValue);
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onMouseMove={handleMouseMove}
            placeholder="Enter your code here"
            className="w-full h-64 p-4 border-2 border-gray-300 rounded-lg font-mono text-sm focus:border-blue-500 focus:outline-none"
          />
          {showMetrics && (
            <p className="mt-2 text-sm text-gray-500">
              Try: typing normally, pasting code, typing very fast, or using
              automation tools
            </p>
          )}
          <div className="flex justify-end">
            <button
              onClick={handleSubmit}
              className="mt-4 bg-blue-500 text-white px-4 py-2 rounded-md"
            >
              Submit
            </button>
          </div>
        </div>

        {/* Implementation Guide */}
        {showMetrics && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold mb-3 text-blue-900">
              Detection Methods
            </h3>
            <ul className="space-y-2 text-sm text-blue-800">
              <li>
                ✓ <strong>Typing Speed Analysis:</strong> Detects superhuman
                speeds (&lt;30ms) and unnatural consistency
              </li>
              <li>
                ✓ <strong>Paste Detection:</strong> Monitors clipboard events
                (Perplexity Comet signature)
              </li>
              <li>
                ✓ <strong>Mouse Tracking:</strong> Flags extensive typing with
                minimal mouse movement
              </li>
              <li>
                ✓ <strong>Pattern Recognition:</strong> Identifies PyAutoGUI's
                robotic intervals
              </li>
              <li>
                ✓ <strong>Burst Detection:</strong> Catches rapid typing
                sequences typical of automation
              </li>
              <li>
                ✓ <strong>Variance Analysis:</strong> Real humans have irregular
                timing patterns
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default BehaviorDetector;
