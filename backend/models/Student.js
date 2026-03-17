const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  examIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Exam" }]
});

module.exports = mongoose.model("Student", studentSchema);
