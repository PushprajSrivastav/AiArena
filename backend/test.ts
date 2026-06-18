import { mistralmodel } from './src/services/model.service.js';
import { z } from "zod";
import { HumanMessage } from "@langchain/core/messages";

async function test() {
    try {
        const schema = z.object({
            solution_1_score: z.number(),
            solution_2_score: z.number(),
            winner: z.string(),
            reasoning: z.string()
        });
        const model = mistralmodel.withStructuredOutput(schema, { name: "judge" });
        const res = await model.invoke([
            new HumanMessage("Rate these solutions. Solution 1: bad. Solution 2: good.")
        ]);
        console.log("Mistral result:", res);
    } catch (e) {
        console.error("Mistral Error:", e);
    }
}
test();
