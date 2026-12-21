type Named { pub field name: Str; }
type F[A: Type] {
    pub static label: Named = Named { name: "family" };
    pub fn identity[B](x: B) -> B { x }
}
F.label: Named;
static next: Int = 1;
