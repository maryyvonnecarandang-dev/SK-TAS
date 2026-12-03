package com.skrrt.sktas.config;

import jakarta.servlet.DispatcherType;
import org.springframework.security.core.session.SessionRegistry;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.SecurityFilterChain;
import com.skrrt.sktas.repository.UserRepository;
import com.skrrt.sktas.security.SessionVersionFilter;
import org.springframework.security.web.access.intercept.AuthorizationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

  @Bean
public SecurityFilterChain securityFilterChain(
        HttpSecurity http,
        SessionRegistry sessionRegistry,
        UserRepository userRepository) throws Exception {

        http
            .authorizeHttpRequests(auth -> auth

                // Allow internal error handling
                .dispatcherTypeMatchers(
                        DispatcherType.ERROR
                ).permitAll()

                // Public transparency endpoints
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/csrf",
                        "/api/projects",
                        "/api/projects/*",
                        "/api/expenses",
                        "/api/expenses/*",
                        "/api/expenses/project/*",
                        "/api/budgets/summary",
                        "/api/budgets/project/*"
                ).permitAll()

                // Public login endpoint
                .requestMatchers(
                        HttpMethod.POST,
                        "/api/auth/login",
                        "/api/auth/register"
                ).permitAll()

                // Retrieve authenticated account
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/auth/me"
                ).authenticated()

                // Chairperson: project management
                .requestMatchers(
                        HttpMethod.POST,
                        "/api/projects"
                ).hasRole("CHAIRPERSON")

                .requestMatchers(
                        HttpMethod.PUT,
                        "/api/projects/*"
                ).hasRole("CHAIRPERSON")

                .requestMatchers(
                        HttpMethod.DELETE,
                        "/api/projects/*"
                ).hasRole("CHAIRPERSON")

                // Treasurer: expense management
                .requestMatchers(
                        HttpMethod.POST,
                        "/api/expenses"
                ).hasRole("TREASURER")

                .requestMatchers(
                        HttpMethod.PUT,
                        "/api/expenses/*"
                ).hasRole("TREASURER")

                .requestMatchers(
                        HttpMethod.DELETE,
                        "/api/expenses/*"
                ).hasRole("TREASURER")

                // Officer account management
                .requestMatchers(
                        HttpMethod.POST,
                        "/api/officers"
                ).hasRole("CHAIRPERSON")

                .requestMatchers(
                        HttpMethod.GET,
                        "/api/officers",
                        "/api/officers/*"
                ).hasRole("CHAIRPERSON")

                .requestMatchers(
                        HttpMethod.PATCH,
                        "/api/officers/*/status"
                ).hasRole("CHAIRPERSON")

                .anyRequest().denyAll()
            )

            // Track authenticated sessions
.sessionManagement(session -> session
        .maximumSessions(-1)
        .sessionRegistry(sessionRegistry)
        .expiredSessionStrategy(event ->
                event.getResponse().setStatus(
                        HttpServletResponse.SC_UNAUTHORIZED
                )
        )
)

            // Session-based login
            .formLogin(form -> form
                .loginPage("/login")
                .loginProcessingUrl("/api/auth/login")
                .usernameParameter("email")
                .passwordParameter("password")

                .successHandler(
                    (request, response, authentication) ->
                        response.setStatus(204)
                )

                .failureHandler(
                    (request, response, exception) ->
                        response.setStatus(401)
                )
            )

            // Secure logout
            .logout(logout -> logout
                .logoutUrl("/api/auth/logout")
                .invalidateHttpSession(true)
                .clearAuthentication(true)
                .deleteCookies("JSESSIONID")

                .logoutSuccessHandler(
                    (request, response, authentication) ->
                        response.setStatus(204)
                )
            )

            // Return HTTP 401 instead of redirecting
            .exceptionHandling(exception -> exception
                .authenticationEntryPoint(
                    (request, response, error) ->
                        response.setStatus(401)
                )
            )

            // Disable saved-request redirects
            .requestCache(cache -> cache.disable())

            // Remove HTTP Basic authentication
            .httpBasic(basic -> basic.disable());

            http.addFilterBefore(
        new SessionVersionFilter(userRepository),
        AuthorizationFilter.class
        );

        return http.build();

    }
}
