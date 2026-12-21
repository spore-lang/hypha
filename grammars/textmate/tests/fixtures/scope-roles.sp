module values {
    static base = 1;
    type Box {
        field value: Int;
        method get() -> Int {
            let result = self.value;
            result
        }
        module helpers { static extra = 2; }
        static default_value = { let seed = helpers.extra; seed };
    }
}
fn use_box() {
    let box = values.Box { value: values.base };
    box.get()
}
static next = use_box();
