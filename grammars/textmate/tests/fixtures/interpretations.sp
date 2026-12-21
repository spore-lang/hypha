type Monoid {
    pub field carrier: Type@<0>;
    pub field op: (carrier, carrier) -> carrier;
    as type = carrier;
    as fn = op;
}
type Nat {
    pub static additive: Monoid = Monoid { carrier: Nat, op: (x, y) => x };
}
type Choice {
    cases {
        case Increment {
            as # carrier
                type: Type@<0> = Int;
            as fn: Int -> Int = n => n + 1;
            pub property example: Int = 42;
        }
    }
}
fn combine(m: Monoid, x: m, y: m) -> m {
    m(x, y)
}
type Element[m: Monoid] { pub field value: m; }
fn combine_elements[m: Monoid](x: Element[m], y: Element[m]) -> m {
    m(x.value, y.value)
}
static chosen = Nat.additive;
