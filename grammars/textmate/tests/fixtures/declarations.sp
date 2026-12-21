type Option[A: Type] {
    cases {
        case None;
        case Some {
            field value: A;
        }
    }

    static empty: Option[A] = Option[_].None {};

    pub fn map[B](function: A -> B) -> (Option[A] -> Option[B]) {
        values => values
    }

    method keep() -> Self {
        self
    }

    field identity: (value: A) -> (value ~= value);
}

fn compose[A, B](left: A -> B, right: B) -> B {
    left
}

fn associativity() -> (1 ~= 1) {
    true
}

fn required(x: Int) -> Int;
