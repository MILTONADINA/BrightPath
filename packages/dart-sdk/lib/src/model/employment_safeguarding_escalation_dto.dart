//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_escalation_dto.g.dart';

/// EmploymentSafeguardingEscalationDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same escalation
/// * [routeRef] - Reference to the human escalation route taken
/// * [reasonRef] - Reference to the recorded escalation reason
/// * [evidenceCustodyRef] - Reference to the lawful evidence custody record
/// * [evidenceCustodianUserId] - User who holds evidence custody
@BuiltValue()
abstract class EmploymentSafeguardingEscalationDto
    implements
        Built<
          EmploymentSafeguardingEscalationDto,
          EmploymentSafeguardingEscalationDtoBuilder
        > {
  /// Client-generated intent id; a replay returns the same escalation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reference to the human escalation route taken
  @BuiltValueField(wireName: r'route_ref')
  String get routeRef;

  /// Reference to the recorded escalation reason
  @BuiltValueField(wireName: r'reason_ref')
  String get reasonRef;

  /// Reference to the lawful evidence custody record
  @BuiltValueField(wireName: r'evidence_custody_ref')
  String? get evidenceCustodyRef;

  /// User who holds evidence custody
  @BuiltValueField(wireName: r'evidence_custodian_user_id')
  String? get evidenceCustodianUserId;

  EmploymentSafeguardingEscalationDto._();

  factory EmploymentSafeguardingEscalationDto([
    void updates(EmploymentSafeguardingEscalationDtoBuilder b),
  ]) = _$EmploymentSafeguardingEscalationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingEscalationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingEscalationDto> get serializer =>
      _$EmploymentSafeguardingEscalationDtoSerializer();
}

class _$EmploymentSafeguardingEscalationDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingEscalationDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingEscalationDto,
    _$EmploymentSafeguardingEscalationDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingEscalationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingEscalationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'route_ref';
    yield serializers.serialize(
      object.routeRef,
      specifiedType: const FullType(String),
    );
    yield r'reason_ref';
    yield serializers.serialize(
      object.reasonRef,
      specifiedType: const FullType(String),
    );
    if (object.evidenceCustodyRef != null) {
      yield r'evidence_custody_ref';
      yield serializers.serialize(
        object.evidenceCustodyRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceCustodianUserId != null) {
      yield r'evidence_custodian_user_id';
      yield serializers.serialize(
        object.evidenceCustodianUserId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingEscalationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentSafeguardingEscalationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'route_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeRef = valueDes;
          break;
        case r'reason_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonRef = valueDes;
          break;
        case r'evidence_custody_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceCustodyRef = valueDes;
          break;
        case r'evidence_custodian_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceCustodianUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentSafeguardingEscalationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingEscalationDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
