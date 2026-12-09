//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_assignment_supersede_dto.g.dart';

/// RecordBoundaryAssignmentSupersedeDto
///
/// Properties:
/// * [intentId]
/// * [baseVersionNo] - Version number the editor reviewed
/// * [cohortVersionId]
/// * [subjectCode]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class RecordBoundaryAssignmentSupersedeDto
    implements
        Built<
          RecordBoundaryAssignmentSupersedeDto,
          RecordBoundaryAssignmentSupersedeDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version number the editor reviewed
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  @BuiltValueField(wireName: r'subject_code')
  String get subjectCode;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  RecordBoundaryAssignmentSupersedeDto._();

  factory RecordBoundaryAssignmentSupersedeDto([
    void updates(RecordBoundaryAssignmentSupersedeDtoBuilder b),
  ]) = _$RecordBoundaryAssignmentSupersedeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryAssignmentSupersedeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryAssignmentSupersedeDto> get serializer =>
      _$RecordBoundaryAssignmentSupersedeDtoSerializer();
}

class _$RecordBoundaryAssignmentSupersedeDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryAssignmentSupersedeDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryAssignmentSupersedeDto,
    _$RecordBoundaryAssignmentSupersedeDto,
  ];

  @override
  final String wireName = r'RecordBoundaryAssignmentSupersedeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryAssignmentSupersedeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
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
    RecordBoundaryAssignmentSupersedeDto object, {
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
    required RecordBoundaryAssignmentSupersedeDtoBuilder result,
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
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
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
  RecordBoundaryAssignmentSupersedeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryAssignmentSupersedeDtoBuilder();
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
