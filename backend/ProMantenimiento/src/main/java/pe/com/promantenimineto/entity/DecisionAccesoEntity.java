package pe.com.promantenimineto.entity;

import java.time.LocalDateTime;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@NoArgsConstructor
@AllArgsConstructor
@Data
@Builder

@Entity(name = "DecisionAccesoEntity")
@Table(name = "decision_acceso")
public class DecisionAccesoEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "visita_id")
    private VisitaEntity visita;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portero_id", nullable = false)
    private UsuarioPerfilEntity portero;

    @Column(name = "identificador_ingresado", nullable = false, length = 120)
    private String identificadorIngresado;

    @Column(name = "tipo_identificador", nullable = false, length = 20)
    private String tipoIdentificador;

    @Column(nullable = false, length = 20)
    private String resultado;

    @Column(length = 300)
    private String motivo;

    @Column(name = "fecha_decision", nullable = false)
    private LocalDateTime fechaDecision;
}
