export type Field = "robotics" | "ai" | "controls" | "software";

export const fieldLabels: Record<Field, string> = {
  robotics: "Robotics",
  ai: "AI",
  controls: "Controls",
  software: "Software",
};

export interface Project {
  sheet: string;
  title: string;
  summary: string;
  stack: string;
  fields: Field[];
  status: string;
  current?: boolean;
  href?: string;
}

export const projects: Project[] = [
  { sheet: "01", title: "Factory cell controls", summary: "A gantry that loads pallets and fails safely.",
    stack: "Siemens S7-1500, SCL, Factory I/O", fields: ["controls"], status: "In progress · Dec 2026", current: true, href: "/work/pick-and-place" },
  { sheet: "02", title: "Arm kinematics library", summary: "The math of a robot arm, written and tested from zero, running in your browser.",
    stack: "C++20, Eigen, WebAssembly", fields: ["robotics", "software"], status: "Planned · Jan 2027" },
  { sheet: "03", title: "Vision-guided pick and place", summary: "A camera finds the objects; a planned arm sorts them.",
    stack: "ROS 2, MoveIt 2, Gazebo, YOLO", fields: ["robotics", "ai"], status: "Planned · Mar 2027" },
  { sheet: "04", title: "Robot learning from demonstrations", summary: "A policy that learns a manipulation task by watching.",
    stack: "PyTorch, LeRobot, ACT", fields: ["robotics", "ai"], status: "Planned · Jun 2027" },
  { sheet: "05", title: "Line Copilot", summary: "An operator dashboard: live PLC data, a 3D view of the cell, and a model that flags faults before they stop the line.",
    stack: "OPC UA, WebSockets, React, three.js, PyTorch", fields: ["software", "ai", "controls"], status: "Planned · Apr 2027" },
  { sheet: "06", title: "EMG-controlled prosthetic hand", summary: "Muscle signals in, hand gestures out.",
    stack: "PyTorch, MuJoCo, Ninapro data", fields: ["ai", "robotics"], status: "Planned · Aug 2027" },
  { sheet: "07", title: "Exam proctor in the browser", summary: "Live webcam checks in the browser: face present, one person, looking at the screen. No video leaves the page.",
    stack: "MediaPipe, TypeScript, WebGL", fields: ["ai", "software"], status: "Planned · 2027" },
];

export const sheetCount = String(projects.length).padStart(2, "0");
