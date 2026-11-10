//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignment_version_body_dto.g.dart';

/// AssignmentVersionBodyDto
///
/// Properties:
/// * [intentId] - Client intent id; a retry with the same id is idempotent
/// * [organizationId] - School (organization) of the assignment
/// * [staffId] - Staff member assigned
/// * [cohortVersionId] - Published cohort version taught
/// * [subjectCode] - Subject code
/// * [effectiveFrom] - First local day of the assignment (YYYY-MM-DD)
/// * [effectiveTo] - Last local day (YYYY-MM-DD); absent = open-ended
@BuiltValue()
abstract class AssignmentVersionBodyDto
    implements
        Built<AssignmentVersionBodyDto, AssignmentVersionBodyDtoBuilder> {
  /// Client intent id; a retry with the same id is idempotent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (organization) of the assignment
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Staff member assigned
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Published cohort version taught
  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  /// Subject code
  @BuiltValueField(wireName: r'subject_code')
  String get subjectCode;

  /// First local day of the assignment (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Last local day (YYYY-MM-DD); absent = open-ended
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  AssignmentVersionBodyDto._();

  factory AssignmentVersionBodyDto([
    void updates(AssignmentVersionBodyDtoBuilder b),
  ]) = _$AssignmentVersionBodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignmentVersionBodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignmentVersionBodyDto> get serializer =>
      _$AssignmentVersionBodyDtoSerializer();
}

class _$AssignmentVersionBodyDtoSerializer
    implements PrimitiveSerializer<AssignmentVersionBodyDto> {
  @override
  final Iterable<Type> types = const [
    AssignmentVersionBodyDto,
    _$AssignmentVersionBodyDto,
  ];

  @override
  final String wireName = r'AssignmentVersionBodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignmentVersionBodyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_version_id';
    yield serializers.serialize(
      object.cohortVersionId,
      specifiedType: const FullType(String),
    );
    yield r'subject_code';
    yield serializers.serialize(
      object.subjectCode,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignmentVersionBodyDto object, {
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
    required AssignmentVersionBodyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'cohort_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortVersionId = valueDes;
          break;
        case r'subject_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectCode = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignmentVersionBodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignmentVersionBodyDtoBuilder();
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
