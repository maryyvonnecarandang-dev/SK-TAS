package com.skrrt.sktas.security;

import com.skrrt.sktas.repository.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

public class SessionVersionFilter extends OncePerRequestFilter {

    private final UserRepository userRepository;

    public SessionVersionFilter(
            UserRepository userRepository) {

        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        Authentication authentication =
                SecurityContextHolder.getContext()
                        .getAuthentication();

        if (authentication != null &&
                authentication.isAuthenticated() &&
                !(authentication instanceof AnonymousAuthenticationToken)) {

            boolean valid =
                    authentication.getPrincipal()
                            instanceof SktasUserDetails principal
                    && userRepository
                            .existsByUserIdAndEnabledTrueAndSessionVersion(
                                    principal.getUserId(),
                                    principal.getSessionVersion()
                            );

            if (!valid) {

                new SecurityContextLogoutHandler()
                        .logout(request, response, authentication);

                response.setStatus(
                        HttpServletResponse.SC_UNAUTHORIZED
                );

                return;
            }
        }

        filterChain.doFilter(request, response);
    }
}
