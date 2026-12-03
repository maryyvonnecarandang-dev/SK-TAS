
package com.skrrt.sktas.repository;

import com.skrrt.sktas.model.User;
import com.skrrt.sktas.model.Role;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    List<User> findByRoleInOrderByUserIdAsc(List<Role> roles);

    Optional<User> findByUserIdAndRoleIn(
            Long userId,
            List<Role> roles
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findForUpdateByUserIdAndRoleIn(
            Long userId,
            List<Role> roles
    );

    boolean existsByUserIdAndEnabledTrueAndSessionVersion(
            Long userId,
            long sessionVersion
    );
}
