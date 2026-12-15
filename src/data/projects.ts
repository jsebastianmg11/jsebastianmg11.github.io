export type Field = "robotics" | "ai" | "controls";

export const fieldLabels: Record<Field, string> = {
  robotics: "Robotics",
  ai: "AI",
  controls: "Controls",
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
  { sheet: "01", title: "Factory cell controls", summary: "A gantry that fills boxes and fails safely.",
    stack: "Siemens S7-1500, SCL, Factory I/O", fields: ["controls"], status: "In progress · Dec 2026", current: true, href: "/work/pick-and-place" },
  { sheet: "02", title: "Arm kinematics library", summary: "The math of a robot arm, written and tested from zero.",
    stack: "C++20, Eigen, WebAssembly", fields: ["robotics"], status: "Planned · Jan 2027" },
  { sheet: "03", title: "Vision-guided pick and place", summary: "A camera finds the objects; a planned arm sorts them.",
    stack: "ROS 2, MoveIt 2, Gazebo, YOLO", fields: ["robotics", "ai"], status: "Planned · Mar 2027" },
  { sheet: "04", title: "Robot learning from demonstrations", summary: "A policy that learns a manipulation task by watching.",
    stack: "PyTorch, LeRobot, ACT", fields: ["robotics", "ai"], status: "Planned · Jun 2027" },
  { sheet: "05", title: "Line Copilot", summary: "A model that notices a production line going wrong.",
    stack: "OPC UA, PyTorch, FastAPI, React", fields: ["ai", "controls"], status: "Planned · Apr 2027" },
  { sheet: "06", title: "EMG-controlled prosthetic hand", summary: "Muscle signals in, hand gestures out.",
    stack: "PyTorch, MuJoCo, Ninapro data", fields: ["ai", "robotics"], status: "Planned · Aug 2027" },
];

export const sheetCount = String(projects.length).padStart(2, "0");
