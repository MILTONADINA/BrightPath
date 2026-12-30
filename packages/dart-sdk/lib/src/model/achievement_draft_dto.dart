//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/achievement_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'achievement_draft_dto.g.dart';

/// AchievementDraftDto
///
/// Properties:
/// * [intentId] - Applies the write once
/// * [studentId]
/// * [recordId] - Set to supersede an existing record
/// * [baseVersion]
/// * [action]
/// * [reason]
/// * [achievement]
@BuiltValue()
abstract class AchievementDraftDto
    implements Built<AchievementDraftDto, AchievementDraftDtoBuilder> {
  /// Applies the write once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Set to supersede an existing record
  @BuiltValueField(wireName: r'record_id')
  String? get recordId;

  @BuiltValueField(wireName: r'base_version')
  int? get baseVersion;

  @BuiltValueField(wireName: r'action')
  AchievementDraftDtoActionEnum? get action;
  // enum actionEnum {  SET,  REVOKE,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'achievement')
  AchievementContentDto? get achievement;

  AchievementDraftDto._();

  factory AchievementDraftDto([void updates(AchievementDraftDtoBuilder b)]) =
      _$AchievementDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AchievementDraftDtoBuilder b) =>
      b..action = AchievementDraftDtoActionEnum.valueOf('SET');

  @BuiltValueSerializer(custom: true)
  static Serializer<AchievementDraftDto> get serializer =>
      _$AchievementDraftDtoSerializer();
}

class _$AchievementDraftDtoSerializer
    implements PrimitiveSerializer<AchievementDraftDto> {
  @override
  final Iterable<Type> types = const [
    AchievementDraftDto,
    _$AchievementDraftDto
  ];

  @override
  final String wireName = r'AchievementDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AchievementDraftDto object, {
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
    if (object.recordId != null) {
      yield r'record_id';
      yield serializers.serialize(
        object.recordId,
        specifiedType: const FullType(String),
      );
    }
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType(int),
      );
    }
    if (object.action != null) {
      yield r'action';
      yield serializers.serialize(
        object.action,
        specifiedType: const FullType(AchievementDraftDtoActionEnum),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.achievement != null) {
      yield r'achievement';
      yield serializers.serialize(
        object.achievement,
        specifiedType: const FullType(AchievementContentDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AchievementDraftDto object, {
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
    required AchievementDraftDtoBuilder result,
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
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'record_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordId = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.baseVersion = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AchievementDraftDtoActionEnum),
          ) as AchievementDraftDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'achievement':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AchievementContentDto),
          ) as AchievementContentDto;
          result.achievement.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AchievementDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AchievementDraftDtoBuilder();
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

class AchievementDraftDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SET')
  static const AchievementDraftDtoActionEnum SET =
      _$achievementDraftDtoActionEnum_SET;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const AchievementDraftDtoActionEnum REVOKE =
      _$achievementDraftDtoActionEnum_REVOKE;

  static Serializer<AchievementDraftDtoActionEnum> get serializer =>
      _$achievementDraftDtoActionEnumSerializer;

  const AchievementDraftDtoActionEnum._(String name) : super(name);

  static BuiltSet<AchievementDraftDtoActionEnum> get values =>
      _$achievementDraftDtoActionEnumValues;
  static AchievementDraftDtoActionEnum valueOf(String name) =>
      _$achievementDraftDtoActionEnumValueOf(name);
}
