import messageHandler from './tgcloud/handlers/message.js';
import callbackHandler from './tgcloud/handlers/callback_query.js';

console.log("==================================================");
console.log("⚡ CODE INTERPRETER TGCLOUD BOT - SIMULATOR");
console.log("==================================================\n");

const mockUser = {
  id: 11223344,
  first_name: "Coder",
  username: "coder_pro"
};

const mockChat = {
  id: 11223344,
  type: "private"
};

async function testInterpreterFlow() {
  console.log("👉 STEP 1: Simulating user sending '/start'...");
  await messageHandler({
    message_id: 1,
    from: mockUser,
    chat: mockChat,
    text: "/start"
  }, { update: {} });

  console.log("\n--------------------------------------------------");
  console.log("👉 STEP 2: Simulating user clicking 'Run Python Sample' button...");
  await callbackHandler({
    id: "cb_run_py",
    from: mockUser,
    message: { chat: mockChat, message_id: 1 },
    data: "run_sample:python"
  }, { update: {} });

  console.log("\n--------------------------------------------------");
  console.log("👉 STEP 3: Simulating user running C++ code: '/cpp #include <iostream>\\nint main() { std::cout << 100 * 2; return 0; }'...");
  await messageHandler({
    message_id: 2,
    from: mockUser,
    chat: mockChat,
    text: "/cpp #include <iostream>\nint main() { std::cout << \"Calculated: \" << 100 * 2 << std::endl; return 0; }"
  }, { update: {} });

  console.log("\n--------------------------------------------------");
  console.log("👉 STEP 4: Simulating user sending a markdown Rust codeblock...");
  await messageHandler({
    message_id: 3,
    from: mockUser,
    chat: mockChat,
    text: "Here is my rust test:\n```rust\nfn main() {\n  let nums = vec![1, 2, 3, 4, 5];\n  println!(\"Rust Vector: {:?}\", nums);\n}\n```"
  }, { update: {} });

  console.log("\n==================================================");
  console.log("✅ CODE INTERPRETER SIMULATION COMPLETED!");
  console.log("==================================================");
}

testInterpreterFlow().catch(console.error);
