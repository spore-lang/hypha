static@<u> Path: [A: Type@<u>, a: A, b: A] -> Type@<u> =
    [A, a, b] => @i -> A@[i = 0 => a, i = 1 => b];
static square = @(i, j) => p@(j, i);
static endpoint = p@0;
static levels = f@<u>[A](x)@1;
