const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
  title: String,
  description: String,
  inputFormat: String,
  outputFormat: String,
  constraints: String,
  sampleInput: String,
  sampleOutput: String,
  testCases: [{ input: String, expected: String }],
  timeLimit: Number
});

module.exports = mongoose.model("Question", questionSchema);
