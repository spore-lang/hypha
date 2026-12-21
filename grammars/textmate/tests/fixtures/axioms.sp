pub axiom static witness: (1 ~= 1);
axiom fn@<u> reflexive[A: Type@<u>](x: A) -> (x ~= x);
type Assumptions {
    pub axiom static constant: (1 ~= 1);
}
fn proof() -> (1 ~= 1) {
    axiom static local: (1 ~= 1);
    local
}
static axiomatic = 1;
static after = Assumptions.constant;
