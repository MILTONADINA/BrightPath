//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'registration_transition_dto.g.dart';

/// RegistrationTransitionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this transition intent
/// * [studentId]
/// * [academicYearId]
/// * [semester]
/// * [baseVersion] - Registration version the caller based this transition on (aggregates plus transitions for the learner, year and semester)
/// * [offeringId] - Offering acted on (drop, withdraw) or given up (correct)
/// * [targetOfferingId] - Replacement offering; required for correct only
/// * [capacityVersion] - Enrolled count the caller observed on the offering the transition acts on (the target for correct). A later change refuses the transition; it is a staleness token, never an authority input.
@BuiltValue()
abstract class RegistrationTransitionDto
    implements
        Built<RegistrationTransitionDto, RegistrationTransitionDtoBuilder> {
  /// Idempotency key for this transition intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'semester')
  num get semester;

  /// Registration version the caller based this transition on (aggregates plus transitions for the learner, year and semester)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Offering acted on (drop, withdraw) or given up (correct)
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Replacement offering; required for correct only
  @BuiltValueField(wireName: r'target_offering_id')
  String? get targetOfferingId;

  /// Enrolled count the caller observed on the offering the transition acts on (the target for correct). A later change refuses the transition; it is a staleness token, never an authority input.
  @BuiltValueField(wireName: r'capacity_version')
  num get capacityVersion;

  RegistrationTransitionDto._();

  factory RegistrationTransitionDto([
    void updates(RegistrationTransitionDtoBuilder b),
  ]) = _$RegistrationTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegistrationTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegistrationTransitionDto> get serializer =>
      _$RegistrationTransitionDtoSerializer();
}

class _$RegistrationTransitionDtoSerializer
    implements PrimitiveSerializer<RegistrationTransitionDto> {
  @override
  final Iterable<Type> types = const [
    RegistrationTransitionDto,
    _$RegistrationTransitionDto,
  ];

  @override
  final String wireName = r'RegistrationTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegistrationTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'semester';
    yield serializers.serialize(
      object.semester,
      specifiedType: const FullType(num),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    if (object.targetOfferingId != null) {
      yield r'target_offering_id';
      yield serializers.serialize(
        object.targetOfferingId,
        specifiedType: const FullType(String),
      );
    }
    yield r'capacity_version';
    yield serializers.serialize(
      object.capacityVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegistrationTransitionDto object, {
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
    required RegistrationTransitionDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'semester':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.semester = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'target_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetOfferingId = valueDes;
          break;
        case r'capacity_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacityVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegistrationTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegistrationTransitionDtoBuilder();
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
