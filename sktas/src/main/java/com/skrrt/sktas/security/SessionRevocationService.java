package com.skrrt.sktas.security;

import com.skrrt.sktas.event.OfficerDisabledEvent;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.core.session.SessionInformation;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.event.TransactionPhase;

@Service
public class SessionRevocationService {

    private final SessionRegistry sessionRegistry;

    // Constructor dependency injection
    public SessionRevocationService(
            SessionRegistry sessionRegistry) {

        this.sessionRegistry = sessionRegistry;
    }

    // Revoke sessions after successful account deactivation
    @TransactionalEventListener(
            phase = TransactionPhase.AFTER_COMMIT
    )
    public void handleOfficerDisabled(
            OfficerDisabledEvent event) {

        for (Object principal : sessionRegistry.getAllPrincipals()) {

            if (principal instanceof UserDetails userDetails &&
                    userDetails.getUsername().equals(event.email())) {

                for (SessionInformation session :
                        sessionRegistry.getAllSessions(principal, false)) {

                    session.expireNow();
                }
            }
        }
    }
}
