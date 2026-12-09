//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_assignment_publish_dto.g.dart';

/// RecordBoundaryAssignmentPublishDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same version
/// * [staffId] - Staff member of this school
/// * [cohortVersionId] - Published cohort version of this school
/// * [subjectCode]
/// * [effectiveFrom]
/// * [effectiveTo] - Last day the assignment holds; omit for open-ended
@BuiltValue()
abstract class RecordBoundaryAssignmentPublishDto
    implements
        Built<
          RecordBoundaryAssignmentPublishDto,
          RecordBoundaryAssignmentPublishDtoBuilder
        > {
  /// Client intent; a replay returns the same version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Staff member of this school
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Published cohort version of this school
  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  @BuiltValueField(wireName: r'subject_code')
  String get subjectCode;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Last day the assignment holds; omit for open-ended
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  RecordBoundaryAssignmentPublishDto._();

  factory RecordBoundaryAssignmentPublishDto([
    void updates(RecordBoundaryAssignmentPublishDtoBuilder b),
  ]) = _$RecordBoundaryAssignmentPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryAssignmentPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryAssignmentPublishDto> get serializer =>
      _$RecordBoundaryAssignmentPublishDtoSerializer();
}

class _$RecordBoundaryAssignmentPublishDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryAssignmentPublishDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryAssignmentPublishDto,
    _$RecordBoundaryAssignmentPublishDto,
  ];

  @override
  final String wireName = r'RecordBoundaryAssignmentPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryAssignmentPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    RecordBoundaryAssignmentPublishDto object, {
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
    required RecordBoundaryAssignmentPublishDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'cohort_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortVersionId = valueDes;
          break;
        case r'subject_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectCode = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  RecordBoundaryAssignmentPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryAssignmentPublishDtoBuilder();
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
