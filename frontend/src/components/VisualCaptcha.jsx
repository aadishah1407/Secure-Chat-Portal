import React, { useState, useEffect, useRef } from 'react';

const VisualCaptcha = ({ onSuccess, onReset }) => {
  const [captchaCode, setCaptchaCode] = useState('');
  const [userInput, setUserInput] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [isIncorrect, setIsIncorrect] = useState(false);
  const canvasRef = useRef(null);

  // Generate random CAPTCHA code
  const generateCaptcha = () => {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    setCaptchaCode(code);
    setUserInput('');
    setIsIncorrect(false);
    drawCaptcha(code);
    if (onReset) onReset();
  };

  // Draw CAPTCHA on canvas
  const drawCaptcha = (code) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    // Clear canvas with white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Add noise lines
    ctx.strokeStyle = '#cccccc';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * width, Math.random() * height);
      ctx.lineTo(Math.random() * width, Math.random() * height);
      ctx.stroke();
    }

    // Add noise dots
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(200, 200, 200, ${Math.random() * 0.5})`;
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw text
    ctx.font = 'bold 40px Arial';
    ctx.fillStyle = '#000000';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < code.length; i++) {
      const xPos = 20 + i * 40;
      const yPos = height / 2 + Math.random() * 10 - 5;
      const rotation = (Math.random() - 0.5) * 0.4;

      ctx.save();
      ctx.translate(xPos, yPos);
      ctx.rotate(rotation);
      ctx.fillText(code[i], 0, 0);
      ctx.restore();
    }

    // Add border
    ctx.strokeStyle = '#999999';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, width, height);
  };

  useEffect(() => {
    generateCaptcha();
  }, []);

  const handleVerify = () => {
    if (userInput.toUpperCase() === captchaCode) {
      setIsVerified(true);
      onSuccess(true);
    } else {
      setIsIncorrect(true);
      setTimeout(() => {
        generateCaptcha();
        setIsVerified(false);
      }, 2000);
    }
  };

  const handleRefresh = () => {
    generateCaptcha();
    setIsVerified(false);
  };

  if (isVerified) {
    return (
      <div className="p-4 bg-green-100 border border-green-400 rounded-lg text-green-800 text-center font-semibold">
        ✅ CAPTCHA Verified! You may proceed.
      </div>
    );
  }

  return (
    <div className="bg-blue-50 p-4 rounded-lg border border-blue-300">
      <p className="text-sm font-medium text-gray-700 mb-3">
        🔒 Enter the characters shown below to verify you are not a robot:
      </p>
      
      {/* CAPTCHA Canvas */}
      <div className="bg-white border-2 border-gray-300 rounded-lg p-2 mb-3 inline-block">
        <canvas
          ref={canvasRef}
          width={250}
          height={80}
          className="block bg-white"
        />
      </div>

      {/* Refresh Button */}
      <button
        type="button"
        onClick={handleRefresh}
        className="ml-2 px-3 py-1 bg-gray-400 hover:bg-gray-500 text-white text-sm rounded transition"
      >
        🔄 Refresh
      </button>

      {/* Input Field */}
      <div className="flex gap-2 mt-3">
        <input
          type="text"
          value={userInput}
          onChange={(e) => setUserInput(e.target.value.toUpperCase())}
          placeholder="Enter CAPTCHA text"
          disabled={isVerified}
          maxLength="6"
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          onKeyPress={(e) => e.key === 'Enter' && !isVerified && handleVerify()}
        />
        <button
          type="button"
          onClick={handleVerify}
          disabled={!userInput || isVerified}
          className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg font-semibold transition"
        >
          Verify
        </button>
      </div>

      {/* Feedback Messages */}
      {isIncorrect && (
        <p className="text-red-600 text-sm mt-2">❌ Incorrect! Please try again.</p>
      )}
    </div>
  );
};

export default VisualCaptcha;
