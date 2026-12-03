package com.skrrt.sktas.security;

import com.skrrt.sktas.model.User;
import org.springframework.security.core.authority.AuthorityUtils;

public class SktasUserDetails extends
        org.springframework.security.core.userdetails.User {

    private final Long userId;
    private final long sessionVersion;

    public SktasUserDetails(User user) {

        super(
                user.getEmail(),
                user.getPasswordHash(),
                user.isEnabled(),
                true,
                true,
                true,
                AuthorityUtils.createAuthorityList(
                        "ROLE_" + user.getRole().name()
                )
        );

        this.userId = user.getUserId();
        this.sessionVersion = user.getSessionVersion();
    }

    public Long getUserId() {
        return userId;
    }

    public long getSessionVersion() {
        return sessionVersion;
    }
}
