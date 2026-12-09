//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_registration_case_create_dto.g.dart';

/// InstitutionModelRegistrationCaseCreateDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [learnerStudentId]
/// * [regulatorRef] - Exact selected regulator reference.
/// * [jurisdictionCode] - ISO 3166-1 alpha-2.
/// * [routeRef] - Exact professional route reference.
/// * [supersedesCaseId] - The current case version this one supersedes (re-binding).
@BuiltValue()
abstract class InstitutionModelRegistrationCaseCreateDto
    implements
        Built<
          InstitutionModelRegistrationCaseCreateDto,
          InstitutionModelRegistrationCaseCreateDtoBuilder
        > {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_student_id')
  String get learnerStudentId;

  /// Exact selected regulator reference.
  @BuiltValueField(wireName: r'regulator_ref')
  String get regulatorRef;

  /// ISO 3166-1 alpha-2.
  @BuiltValueField(wireName: r'jurisdiction_code')
  String get jurisdictionCode;

  /// Exact professional route reference.
  @BuiltValueField(wireName: r'route_ref')
  String get routeRef;

  /// The current case version this one supersedes (re-binding).
  @BuiltValueField(wireName: r'supersedes_case_id')
  String? get supersedesCaseId;

  InstitutionModelRegistrationCaseCreateDto._();

  factory InstitutionModelRegistrationCaseCreateDto([
    void updates(InstitutionModelRegistrationCaseCreateDtoBuilder b),
  ]) = _$InstitutionModelRegistrationCaseCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelRegistrationCaseCreateDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelRegistrationCaseCreateDto> get serializer =>
      _$InstitutionModelRegistrationCaseCreateDtoSerializer();
}

class _$InstitutionModelRegistrationCaseCreateDtoSerializer
    implements PrimitiveSerializer<InstitutionModelRegistrationCaseCreateDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelRegistrationCaseCreateDto,
    _$InstitutionModelRegistrationCaseCreateDto,
  ];

  @override
  final String wireName = r'InstitutionModelRegistrationCaseCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelRegistrationCaseCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_student_id';
    yield serializers.serialize(
      object.learnerStudentId,
      specifiedType: const FullType(String),
    );
    yield r'regulator_ref';
    yield serializers.serialize(
      object.regulatorRef,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction_code';
    yield serializers.serialize(
      object.jurisdictionCode,
      specifiedType: const FullType(String),
    );
    yield r'route_ref';
    yield serializers.serialize(
      object.routeRef,
      specifiedType: const FullType(String),
    );
    if (object.supersedesCaseId != null) {
      yield r'supersedes_case_id';
      yield serializers.serialize(
        object.supersedesCaseId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelRegistrationCaseCreateDto object, {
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
    required InstitutionModelRegistrationCaseCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'learner_student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerStudentId = valueDes;
          break;
        case r'regulator_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regulatorRef = valueDes;
          break;
        case r'jurisdiction_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdictionCode = valueDes;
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
        case r'supersedes_case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesCaseId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelRegistrationCaseCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelRegistrationCaseCreateDtoBuilder();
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
