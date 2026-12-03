
package com.skrrt.sktas.config;

import com.skrrt.sktas.service.UserService;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(
        name = "sktas.bootstrap.enabled",
        havingValue = "true"
)
public class ChairpersonInitializer implements CommandLineRunner {

    private final UserService userService;

    public ChairpersonInitializer(UserService userService) {
        this.userService = userService;
    }

    @Override
    public void run(String... args) {

        String fullName =
                System.getenv("SKTAS_BOOTSTRAP_NAME");

        String email =
                System.getenv("SKTAS_BOOTSTRAP_EMAIL");

        String password =
                System.getenv("SKTAS_BOOTSTRAP_PASSWORD");

        userService.initializeChairperson(
                fullName,
                email,
                password
        );

        System.out.println(
                "Initial Chairperson account created successfully.");
    }
}
