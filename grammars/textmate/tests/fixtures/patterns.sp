static result: Option[Int] = match values {
    LinkedList[_].Cons { head: let head, tail: let tail } => head,
    Option[_].Some { value: let item } => item,
    Option[_].Some { value: let value } => value,
    Option[_].None { ... } => none
};

static flag: Bool = if true { 1 } else { 2 };
