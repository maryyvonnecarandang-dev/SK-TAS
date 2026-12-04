package com.skrrt.sktas.config;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;

import com.skrrt.sktas.repository.UserRepository;
import com.skrrt.sktas.security.SessionVersionFilter;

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

                // Allow integrated frontend pages and resources
                .requestMatchers(
                    HttpMethod.GET,
                    "/Login.html",
                    "/Register.html",
                    "/Main.html",
                    "/css/**",
                    "/js/core/sk-api.js",
                    "/js/pages/Login.js",
                    "/js/pages/Register.js",
                    "/js/pages/Main.js"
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

                // Public authentication endpoints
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

                // Receipt management
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/receipts/expense/*"
                ).hasRole("TREASURER")

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/receipts/expense/*"
                ).hasAnyRole(
                    "CHAIRPERSON",
                    "TREASURER",
                    "SECRETARY"
                )

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/receipts/*/download"
                ).hasAnyRole(
                    "CHAIRPERSON",
                    "TREASURER",
                    "SECRETARY"
                )

                // Resident suggestions
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/suggestions"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/suggestions"
                ).hasRole("RESIDENT")

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/suggestions/mine"
                ).hasRole("RESIDENT")

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/suggestions/review"
                ).hasRole("CHAIRPERSON")

                .requestMatchers(
                    HttpMethod.PATCH,
                    "/api/suggestions/*/review"
                ).hasRole("CHAIRPERSON")

                // Community voting
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/suggestions/*/votes"
                ).hasRole("RESIDENT")

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/suggestions/*/votes"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/suggestions/*/votes/me"
                ).hasRole("RESIDENT")

                // Project feedback
                .requestMatchers(
                    HttpMethod.POST,
                    "/api/feedback/project/*"
                ).hasRole("RESIDENT")

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/feedback/project/*/summary"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/feedback/project/*/me"
                ).hasRole("RESIDENT")

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/feedback/project/*"
                ).hasAnyRole(
                    "CHAIRPERSON",
                    "SECRETARY"
                )

                // Audit trail
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/audit"
                ).hasRole("CHAIRPERSON")

                // Financial anomaly detection
                .requestMatchers(
                    HttpMethod.GET,
                    "/api/anomalies"
                ).hasAnyRole(
                    "CHAIRPERSON",
                    "TREASURER"
                )

                // Deny unspecified requests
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

            // Disable HTTP Basic authentication
            .httpBasic(basic -> basic.disable());

        http.addFilterBefore(
            new SessionVersionFilter(userRepository),
            AuthorizationFilter.class
        );

        return http.build();
    }
}
