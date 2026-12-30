//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/membership_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'membership_draft_dto.g.dart';

/// MembershipDraftDto
///
/// Properties:
/// * [intentId] - Applies the write once
/// * [studentId]
/// * [recordId] - Set to supersede an existing record
/// * [baseVersion]
/// * [action]
/// * [reason]
/// * [membership]
@BuiltValue()
abstract class MembershipDraftDto
    implements Built<MembershipDraftDto, MembershipDraftDtoBuilder> {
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
  MembershipDraftDtoActionEnum? get action;
  // enum actionEnum {  SET,  REVOKE,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'membership')
  MembershipContentDto? get membership;

  MembershipDraftDto._();

  factory MembershipDraftDto([void updates(MembershipDraftDtoBuilder b)]) =
      _$MembershipDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MembershipDraftDtoBuilder b) =>
      b..action = MembershipDraftDtoActionEnum.valueOf('SET');

  @BuiltValueSerializer(custom: true)
  static Serializer<MembershipDraftDto> get serializer =>
      _$MembershipDraftDtoSerializer();
}

class _$MembershipDraftDtoSerializer
    implements PrimitiveSerializer<MembershipDraftDto> {
  @override
  final Iterable<Type> types = const [MembershipDraftDto, _$MembershipDraftDto];

  @override
  final String wireName = r'MembershipDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MembershipDraftDto object, {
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
        specifiedType: const FullType(MembershipDraftDtoActionEnum),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.membership != null) {
      yield r'membership';
      yield serializers.serialize(
        object.membership,
        specifiedType: const FullType(MembershipContentDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MembershipDraftDto object, {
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
    required MembershipDraftDtoBuilder result,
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
            specifiedType: const FullType(MembershipDraftDtoActionEnum),
          ) as MembershipDraftDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'membership':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(MembershipContentDto),
          ) as MembershipContentDto;
          result.membership.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MembershipDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MembershipDraftDtoBuilder();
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

class MembershipDraftDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SET')
  static const MembershipDraftDtoActionEnum SET =
      _$membershipDraftDtoActionEnum_SET;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const MembershipDraftDtoActionEnum REVOKE =
      _$membershipDraftDtoActionEnum_REVOKE;

  static Serializer<MembershipDraftDtoActionEnum> get serializer =>
      _$membershipDraftDtoActionEnumSerializer;

  const MembershipDraftDtoActionEnum._(String name) : super(name);

  static BuiltSet<MembershipDraftDtoActionEnum> get values =>
      _$membershipDraftDtoActionEnumValues;
  static MembershipDraftDtoActionEnum valueOf(String name) =>
      _$membershipDraftDtoActionEnumValueOf(name);
}
