import next from "eslint-config-next";
// The React-compiler rules below flag deliberate patterns here (load-on-mount effects, a ref holding the latest callback). Kept visible as warnings.
const relaxed = { "react-hooks/set-state-in-effect": "warn", "react-hooks/refs": "warn" };
export default [...next, { rules: relaxed }, { ignores: [".next/**", "evals/out/**", "node_modules/**"] }];
