fn map_identity(value: A) -> (
    map(identity[A])(Option[_].Some { value: value })
    ~= Option[_].Some { value: value }
) {
    true
}

static compared: Bool = x == y;
static path: Path[A, x, y] = x ~= y;
static arrow: Type = A -> B;
static lambda: Int -> Int = value => value;
