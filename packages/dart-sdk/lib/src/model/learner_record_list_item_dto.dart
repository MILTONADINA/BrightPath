//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_record_in_force_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_record_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_record_list_item_dto.g.dart';

/// LearnerRecordListItemDto
///
/// Properties:
/// * [versionId]
/// * [recordId]
/// * [schoolId]
/// * [studentId]
/// * [version]
/// * [action]
/// * [reason]
/// * [draftedBy]
/// * [draftedAt]
/// * [publishedAt]
/// * [content]
/// * [draftedByName]
/// * [inForce]
@BuiltValue()
abstract class LearnerRecordListItemDto
    implements
        Built<LearnerRecordListItemDto, LearnerRecordListItemDtoBuilder> {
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
  LearnerRecordListItemDtoActionEnum get action;
  // enum actionEnum {  SET,  REVOKE,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'drafted_at')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'content')
  LearnerRecordContentDto? get content;

  @BuiltValueField(wireName: r'drafted_by_name')
  String? get draftedByName;

  @BuiltValueField(wireName: r'in_force')
  LearnerRecordInForceDto? get inForce;

  LearnerRecordListItemDto._();

  factory LearnerRecordListItemDto(
          [void updates(LearnerRecordListItemDtoBuilder b)]) =
      _$LearnerRecordListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerRecordListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRecordListItemDto> get serializer =>
      _$LearnerRecordListItemDtoSerializer();
}

class _$LearnerRecordListItemDtoSerializer
    implements PrimitiveSerializer<LearnerRecordListItemDto> {
  @override
  final Iterable<Type> types = const [
    LearnerRecordListItemDto,
    _$LearnerRecordListItemDto
  ];

  @override
  final String wireName = r'LearnerRecordListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRecordListItemDto object, {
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
      specifiedType: const FullType(LearnerRecordListItemDtoActionEnum),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'drafted_at';
    yield serializers.serialize(
      object.draftedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType(LearnerRecordContentDto),
      );
    }
    if (object.draftedByName != null) {
      yield r'drafted_by_name';
      yield serializers.serialize(
        object.draftedByName,
        specifiedType: const FullType(String),
      );
    }
    if (object.inForce != null) {
      yield r'in_force';
      yield serializers.serialize(
        object.inForce,
        specifiedType: const FullType(LearnerRecordInForceDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerRecordListItemDto object, {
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
    required LearnerRecordListItemDtoBuilder result,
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
            specifiedType: const FullType(LearnerRecordListItemDtoActionEnum),
          ) as LearnerRecordListItemDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'drafted_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.draftedAt = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerRecordContentDto),
          ) as LearnerRecordContentDto;
          result.content.replace(valueDes);
          break;
        case r'drafted_by_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedByName = valueDes;
          break;
        case r'in_force':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerRecordInForceDto),
          ) as LearnerRecordInForceDto;
          result.inForce.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerRecordListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerRecordListItemDtoBuilder();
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

class LearnerRecordListItemDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SET')
  static const LearnerRecordListItemDtoActionEnum SET =
      _$learnerRecordListItemDtoActionEnum_SET;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const LearnerRecordListItemDtoActionEnum REVOKE =
      _$learnerRecordListItemDtoActionEnum_REVOKE;

  static Serializer<LearnerRecordListItemDtoActionEnum> get serializer =>
      _$learnerRecordListItemDtoActionEnumSerializer;

  const LearnerRecordListItemDtoActionEnum._(String name) : super(name);

  static BuiltSet<LearnerRecordListItemDtoActionEnum> get values =>
      _$learnerRecordListItemDtoActionEnumValues;
  static LearnerRecordListItemDtoActionEnum valueOf(String name) =>
      _$learnerRecordListItemDtoActionEnumValueOf(name);
}
