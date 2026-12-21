type Expr[A: Type] { cases { case IntLit <: Expr[Int] { field value: Int; } } }
static wrong: Expr[Bool] = Expr.IntLit { value: 1 };
fn false_refl() -> (1 ~= 2) { true }
