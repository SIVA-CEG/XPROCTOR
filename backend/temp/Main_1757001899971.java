import java.util.Scanner;

public class Main {
    // Function to calculate factorial
    public static long factorial(int n) {
        if (n < 0) {
            return 0; // undefined for negative numbers
        }

        long result = 1;
        for (int i = 2; i <= n; i++) {
            result *= i;
        }

        return result;
    }

    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        int n = scanner.nextInt(); // Input number
        System.out.println(factorial(n)); // Output factorial
    }
}
