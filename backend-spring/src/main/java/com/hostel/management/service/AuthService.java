package com.hostel.management.service;

import com.hostel.management.dto.AuthDtos;
import com.hostel.management.entity.Receptionist;
import com.hostel.management.exception.BadRequestException;
import com.hostel.management.exception.ResourceNotFoundException;
import com.hostel.management.repository.ReceptionistRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final ReceptionistRepository receptionistRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(ReceptionistRepository receptionistRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService) {
        this.receptionistRepository = receptionistRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthDtos.AuthResponse signup(AuthDtos.SignupRequest request) {
        String username = request.getUsername() != null ? request.getUsername().trim() : "";
        String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        String fullName = request.getFullName() != null ? request.getFullName().trim() : "";

        if (username.isEmpty() || email.isEmpty() || fullName.isEmpty()) {
            throw new BadRequestException("Full name, email, and username are required");
        }

        if (receptionistRepository.existsByUsername(username)) {
            throw new BadRequestException("Username already taken — try a different username");
        }
        if (receptionistRepository.existsByEmail(email)) {
            throw new BadRequestException("Email already registered — use another email or sign in");
        }

        Receptionist receptionist = new Receptionist();
        receptionist.setFullName(fullName);
        receptionist.setEmail(email);
        receptionist.setUsername(username);
        receptionist.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        String phone = request.getPhone();
        receptionist.setPhone(phone != null && !phone.isBlank() ? phone.trim() : null);
        receptionist.setActive(true);

        receptionist = receptionistRepository.save(receptionist);
        return buildAuthResponse(receptionist);
    }

    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest request) {
        Receptionist receptionist = receptionistRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new BadRequestException("Invalid username or password"));

        if (!Boolean.TRUE.equals(receptionist.getActive())) {
            throw new BadRequestException("Account is deactivated");
        }
        if (!passwordEncoder.matches(request.getPassword(), receptionist.getPasswordHash())) {
            throw new BadRequestException("Invalid username or password");
        }

        return buildAuthResponse(receptionist);
    }

    public AuthDtos.ReceptionistProfile getProfile(Integer id) {
        Receptionist receptionist = receptionistRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Receptionist not found"));
        return toProfile(receptionist);
    }

    private AuthDtos.AuthResponse buildAuthResponse(Receptionist receptionist) {
        AuthDtos.AuthResponse response = new AuthDtos.AuthResponse();
        response.setToken(jwtService.generateToken(receptionist.getId(), receptionist.getUsername()));
        response.setReceptionist(toProfile(receptionist));
        return response;
    }

    private AuthDtos.ReceptionistProfile toProfile(Receptionist receptionist) {
        AuthDtos.ReceptionistProfile profile = new AuthDtos.ReceptionistProfile();
        profile.setId(receptionist.getId());
        profile.setFullName(receptionist.getFullName());
        profile.setEmail(receptionist.getEmail());
        profile.setUsername(receptionist.getUsername());
        profile.setPhone(receptionist.getPhone());
        return profile;
    }
}
