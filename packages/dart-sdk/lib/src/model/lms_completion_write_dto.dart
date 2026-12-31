//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_completion_write_dto.g.dart';

/// LmsCompletionWriteDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [preparedBy]
/// * [reason]
/// * [evidenceRef]
/// * [courseId]
/// * [moduleId]
/// * [learnerId]
/// * [outcomeRef]
/// * [criterionVersion]
/// * [sourceVersion]
@BuiltValue()
abstract class LmsCompletionWriteDto
    implements Built<LmsCompletionWriteDto, LmsCompletionWriteDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'preparedBy')
  String get preparedBy;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'courseId')
  String get courseId;

  @BuiltValueField(wireName: r'moduleId')
  String get moduleId;

  @BuiltValueField(wireName: r'learnerId')
  String get learnerId;

  @BuiltValueField(wireName: r'outcomeRef')
  String get outcomeRef;

  @BuiltValueField(wireName: r'criterionVersion')
  String get criterionVersion;

  @BuiltValueField(wireName: r'sourceVersion')
  String get sourceVersion;

  LmsCompletionWriteDto._();

  factory LmsCompletionWriteDto(
      [void updates(LmsCompletionWriteDtoBuilder b)]) = _$LmsCompletionWriteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsCompletionWriteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsCompletionWriteDto> get serializer =>
      _$LmsCompletionWriteDtoSerializer();
}

class _$LmsCompletionWriteDtoSerializer
    implements PrimitiveSerializer<LmsCompletionWriteDto> {
  @override
  final Iterable<Type> types = const [
    LmsCompletionWriteDto,
    _$LmsCompletionWriteDto
  ];

  @override
  final String wireName = r'LmsCompletionWriteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsCompletionWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'preparedBy';
    yield serializers.serialize(
      object.preparedBy,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'courseId';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
    yield r'moduleId';
    yield serializers.serialize(
      object.moduleId,
      specifiedType: const FullType(String),
    );
    yield r'learnerId';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'outcomeRef';
    yield serializers.serialize(
      object.outcomeRef,
      specifiedType: const FullType(String),
    );
    yield r'criterionVersion';
    yield serializers.serialize(
      object.criterionVersion,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsCompletionWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LmsCompletionWriteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'preparedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.preparedBy = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'courseId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseId = valueDes;
          break;
        case r'moduleId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.moduleId = valueDes;
          break;
        case r'learnerId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'outcomeRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.outcomeRef = valueDes;
          break;
        case r'criterionVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.criterionVersion = valueDes;
          break;
        case r'sourceVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsCompletionWriteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsCompletionWriteDtoBuilder();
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
