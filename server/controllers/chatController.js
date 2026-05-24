const { GoogleGenerativeAI } = require("@google/generative-ai");
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Subject = require('../models/Subject');

const handleChat = async (req, res) => {
  const { message, history, contextData } = req.body;
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-pro" });

  try {
    const chat = model.startChat({
      history: history || [],
      generationConfig: {
        maxOutputTokens: 500,
      },
    });

    const systemPrompt = `
      You are the "Smart AI Attendance Assistant". 
      You help students and teachers manage their academic life.
      Current Context: ${JSON.stringify(contextData)}
      User Message: ${message}
      
      Be professional, helpful, and concise. Use the context to answer specific questions about attendance or subjects if available.
    `;

    const result = await chat.sendMessage(systemPrompt);
    const response = await result.response;
    res.json({ reply: response.text() });
  } catch (error) {
    console.error('Chat Error:', error);
    res.status(500).json({ message: 'AI is currently unavailable' });
  }
};

module.exports = { handleChat };
