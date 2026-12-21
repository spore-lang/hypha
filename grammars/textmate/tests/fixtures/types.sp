type@<u, v> Category {
    field Obj: Type@<u + 1 \/ v>;
}

type@<u> Family[A: Type@<u>] {
    field@<u> entry[B: Type@<u>]: A -> B;
}

type Vec[A: Type, n: Nat] {
    cases {
        case Nil[A] <: Vec[A, Nat.Zero {}];
        case Cons[A, n: Nat] <: Vec[A, Nat.Succ { previous: n }] {
            field head: A;
            field tail: Vec[A, n];
        }
    }
}

type Monad <: Selective {}

type Item: Type {
    pub static kind: Kind = Kind {};
}

static Positive = Int when self > 0;
