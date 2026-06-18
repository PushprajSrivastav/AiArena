import { HumanMessage } from "@langchain/core/messages";
import { StateSchema, MessagesValue, ReducedValue, StateGraph, START, END } from "@langchain/langgraph";
import type { GraphNode } from "@langchain/langgraph";
import { z } from "zod";
import { mistralmodel } from "./model.service.js";
import { geminimodel } from "./model.service.js";
import { cohereModel } from "./model.service.js";
import { createAgent, providerStrategy } from "langchain"
const State = new StateSchema({
    messages: MessagesValue,
    model_1_name: new ReducedValue(z.string().default("mistral"), {
        reducer: (current, next) => { return next }
    }),
    model_2_name: new ReducedValue(z.string().default("cohere"), {
        reducer: (current, next) => { return next }
    }),
    solution_1: new ReducedValue(z.string().default(""), {
        reducer: (current, next) => { return next }
    }),
    solution_2: new ReducedValue(z.string().default(""), {
        reducer: (current, next) => { return next }
    }),
    judge_recommendation: new ReducedValue(z.object({
        solution_1_score: z.number(),
        solution_2_score: z.number(),
        winner: z.string(),
        reasoning: z.string()
    }), {
        reducer: (current, next) => { return next }
    })
})

const modelsMap: Record<string, any> = {
    mistral: mistralmodel,
    gemini: geminimodel,
    cohere: cohereModel
};

const solutionNode = async (state: any) => {
    console.log("state: ", state.messages[0]);
    
    const m1 = modelsMap[state.model_1_name] || mistralmodel;
    const m2 = modelsMap[state.model_2_name] || cohereModel;

    const userMessage = state.messages[0]?.content || state.messages[0]?.text || "";

    const [output1, output2] = await Promise.all([
        m1.invoke(userMessage),
        m2.invoke(userMessage),
    ])
    return {
        solution_1: output1.content,
        solution_2: output2.content,
    };
}

const judgenode = async (state: any) => {
    const { solution_1, solution_2, model_1_name, model_2_name } = state;
    
    const schema = z.object({
        solution_1_score: z.number().min(0).max(10).describe(`score of the solution 1 (${model_1_name})`),
        solution_2_score: z.number().min(0).max(10).describe(`score of the solution 2 (${model_2_name})`),
        winner: z.string().describe("winner of the solution_1 or solution_2"),
        reasoning: z.string().describe("reasoning of the winner")
    });

    const userMessage = state.messages[0]?.content || state.messages[0]?.text || "";

    const promptMessage = new HumanMessage(`
        Here are two solutions for the user's query. Please rate them and determine the winner.
        User Query: "${userMessage}"
        Solution 1 (${model_1_name}): ${solution_1}
        Solution 2 (${model_2_name}): ${solution_2}
    `);

    let result;
    try {
        const judgeModel = geminimodel.withStructuredOutput(schema);
        result = await judgeModel.invoke([promptMessage]);
    } catch (error) {
        console.warn("Gemini judge failed (likely due to high demand), falling back to Mistral:", error);
        const fallbackJudgeModel = mistralmodel.withStructuredOutput(schema, { name: "judge" });
        result = await fallbackJudgeModel.invoke([promptMessage]);
    }

    return {
        judge_recommendation: JSON.stringify(result)
    }
}

const graph = new StateGraph(State)
    .addNode("solution", solutionNode)
    .addNode("judge", judgenode)
    .addEdge(START, "solution")
    .addEdge("solution", "judge")
    .addEdge("judge", END)
    .compile();

export default async function (userMessage: string, model1: string = 'mistral', model2: string = 'cohere') {
    const result = await graph.invoke({
        messages: [new HumanMessage({ content: userMessage })],
        model_1_name: model1,
        model_2_name: model2
    })
    console.log("Graph Invocation Result:", result);

    let recommendation = result.judge_recommendation;
    if (typeof recommendation === 'string') {
        try {
            recommendation = JSON.parse(recommendation);
        } catch (e) {
            console.error("Error parsing judge_recommendation:", e);
        }
    }

    return {
        solution_1: result.solution_1,
        solution_2: result.solution_2,
        judge_recommendation: recommendation
    };
}
