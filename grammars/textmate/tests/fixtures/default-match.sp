type Flag {
    cases { case Disabled; case Enabled; }
    match Flag.Enabled {};
}

type Status {
    pub field code: Int;
    match Status { code: 0 };
}
type UserType {
    pub field score: Int;
    pub method eligible() -> Bool { self.score > 0 }
}

fn read(user: UserType, status: Status) -> Int {
    if user.eligible(), Status { code: let n } = status { n } else { 0 }
}
fn accepted(status: Status) -> Int {
    if status { 1 } else { 0 }
}
fn original(status: Status) -> Int {
    match status { Status { code: 0 } => 1, _ => 0 }
}
