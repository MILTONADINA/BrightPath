//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_policy_version_response_dto.g.dart';

/// InstitutionModelPolicyVersionResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [agePolicy]
/// * [guardianPolicy]
/// * [calendarPolicy]
/// * [gradingPolicy]
/// * [attendancePolicy]
/// * [createdAt]
@BuiltValue()
abstract class InstitutionModelPolicyVersionResponseDto
    implements
        Built<
          InstitutionModelPolicyVersionResponseDto,
          InstitutionModelPolicyVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'age_policy')
  JsonObject get agePolicy;

  @BuiltValueField(wireName: r'guardian_policy')
  JsonObject get guardianPolicy;

  @BuiltValueField(wireName: r'calendar_policy')
  JsonObject get calendarPolicy;

  @BuiltValueField(wireName: r'grading_policy')
  JsonObject get gradingPolicy;

  @BuiltValueField(wireName: r'attendance_policy')
  JsonObject get attendancePolicy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  InstitutionModelPolicyVersionResponseDto._();

  factory InstitutionModelPolicyVersionResponseDto([
    void updates(InstitutionModelPolicyVersionResponseDtoBuilder b),
  ]) = _$InstitutionModelPolicyVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelPolicyVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelPolicyVersionResponseDto> get serializer =>
      _$InstitutionModelPolicyVersionResponseDtoSerializer();
}

class _$InstitutionModelPolicyVersionResponseDtoSerializer
    implements PrimitiveSerializer<InstitutionModelPolicyVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelPolicyVersionResponseDto,
    _$InstitutionModelPolicyVersionResponseDto,
  ];

  @override
  final String wireName = r'InstitutionModelPolicyVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelPolicyVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'age_policy';
    yield serializers.serialize(
      object.agePolicy,
      specifiedType: const FullType(JsonObject),
    );
    yield r'guardian_policy';
    yield serializers.serialize(
      object.guardianPolicy,
      specifiedType: const FullType(JsonObject),
    );
    yield r'calendar_policy';
    yield serializers.serialize(
      object.calendarPolicy,
      specifiedType: const FullType(JsonObject),
    );
    yield r'grading_policy';
    yield serializers.serialize(
      object.gradingPolicy,
      specifiedType: const FullType(JsonObject),
    );
    yield r'attendance_policy';
    yield serializers.serialize(
      object.attendancePolicy,
      specifiedType: const FullType(JsonObject),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelPolicyVersionResponseDto object, {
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
    required InstitutionModelPolicyVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'age_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.agePolicy = valueDes;
          break;
        case r'guardian_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.guardianPolicy = valueDes;
          break;
        case r'calendar_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.calendarPolicy = valueDes;
          break;
        case r'grading_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.gradingPolicy = valueDes;
          break;
        case r'attendance_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.attendancePolicy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelPolicyVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelPolicyVersionResponseDtoBuilder();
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
