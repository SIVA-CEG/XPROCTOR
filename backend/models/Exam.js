const mongoose = require("mongoose");

const examSchema = new mongoose.Schema({
  title: String,
  teacherEmail: String,
  studentEmails: [String],
  questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Question" }],
  startTime: Date,
  endTime: Date
});

module.exports = mongoose.model("Exam", examSchema);
