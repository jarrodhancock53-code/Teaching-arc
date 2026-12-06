import next from "eslint-config-next";
export default [...next, { ignores: [".next/**", "evals/out/**", "node_modules/**"] }];
