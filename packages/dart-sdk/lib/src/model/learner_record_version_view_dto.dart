//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_record_version_view_dto.g.dart';

/// LearnerRecordVersionViewDto
///
/// Properties:
/// * [versionId]
/// * [recordId]
/// * [schoolId]
/// * [studentId]
/// * [version]
/// * [action]
@BuiltValue()
abstract class LearnerRecordVersionViewDto
    implements
        Built<LearnerRecordVersionViewDto, LearnerRecordVersionViewDtoBuilder> {
  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'action')
  LearnerRecordVersionViewDtoActionEnum get action;
  // enum actionEnum {  SET,  REVOKE,  };

  LearnerRecordVersionViewDto._();

  factory LearnerRecordVersionViewDto(
          [void updates(LearnerRecordVersionViewDtoBuilder b)]) =
      _$LearnerRecordVersionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerRecordVersionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRecordVersionViewDto> get serializer =>
      _$LearnerRecordVersionViewDtoSerializer();
}

class _$LearnerRecordVersionViewDtoSerializer
    implements PrimitiveSerializer<LearnerRecordVersionViewDto> {
  @override
  final Iterable<Type> types = const [
    LearnerRecordVersionViewDto,
    _$LearnerRecordVersionViewDto
  ];

  @override
  final String wireName = r'LearnerRecordVersionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRecordVersionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(LearnerRecordVersionViewDtoActionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerRecordVersionViewDto object, {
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
    required LearnerRecordVersionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.versionId = valueDes;
          break;
        case r'record_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordId = valueDes;
          break;
        case r'school_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.version = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LearnerRecordVersionViewDtoActionEnum),
          ) as LearnerRecordVersionViewDtoActionEnum;
          result.action = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerRecordVersionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerRecordVersionViewDtoBuilder();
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

class LearnerRecordVersionViewDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SET')
  static const LearnerRecordVersionViewDtoActionEnum SET =
      _$learnerRecordVersionViewDtoActionEnum_SET;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const LearnerRecordVersionViewDtoActionEnum REVOKE =
      _$learnerRecordVersionViewDtoActionEnum_REVOKE;

  static Serializer<LearnerRecordVersionViewDtoActionEnum> get serializer =>
      _$learnerRecordVersionViewDtoActionEnumSerializer;

  const LearnerRecordVersionViewDtoActionEnum._(String name) : super(name);

  static BuiltSet<LearnerRecordVersionViewDtoActionEnum> get values =>
      _$learnerRecordVersionViewDtoActionEnumValues;
  static LearnerRecordVersionViewDtoActionEnum valueOf(String name) =>
      _$learnerRecordVersionViewDtoActionEnumValueOf(name);
}
