//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_hold_draft_dto.g.dart';

/// LmsHoldDraftDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [reason]
/// * [evidenceRef]
/// * [action]
/// * [contributionId]
/// * [holdRef]
@BuiltValue()
abstract class LmsHoldDraftDto
    implements Built<LmsHoldDraftDto, LmsHoldDraftDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'action')
  LmsHoldDraftDtoActionEnum get action;
  // enum actionEnum {  place,  release,  };

  @BuiltValueField(wireName: r'contributionId')
  String get contributionId;

  @BuiltValueField(wireName: r'holdRef')
  String get holdRef;

  LmsHoldDraftDto._();

  factory LmsHoldDraftDto([void updates(LmsHoldDraftDtoBuilder b)]) =
      _$LmsHoldDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsHoldDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsHoldDraftDto> get serializer =>
      _$LmsHoldDraftDtoSerializer();
}

class _$LmsHoldDraftDtoSerializer
    implements PrimitiveSerializer<LmsHoldDraftDto> {
  @override
  final Iterable<Type> types = const [LmsHoldDraftDto, _$LmsHoldDraftDto];

  @override
  final String wireName = r'LmsHoldDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsHoldDraftDto object, {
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
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(LmsHoldDraftDtoActionEnum),
    );
    yield r'contributionId';
    yield serializers.serialize(
      object.contributionId,
      specifiedType: const FullType(String),
    );
    yield r'holdRef';
    yield serializers.serialize(
      object.holdRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsHoldDraftDto object, {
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
    required LmsHoldDraftDtoBuilder result,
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
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsHoldDraftDtoActionEnum),
          ) as LmsHoldDraftDtoActionEnum;
          result.action = valueDes;
          break;
        case r'contributionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contributionId = valueDes;
          break;
        case r'holdRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.holdRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsHoldDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsHoldDraftDtoBuilder();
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

class LmsHoldDraftDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'place')
  static const LmsHoldDraftDtoActionEnum place =
      _$lmsHoldDraftDtoActionEnum_place;
  @BuiltValueEnumConst(wireName: r'release')
  static const LmsHoldDraftDtoActionEnum release =
      _$lmsHoldDraftDtoActionEnum_release;

  static Serializer<LmsHoldDraftDtoActionEnum> get serializer =>
      _$lmsHoldDraftDtoActionEnumSerializer;

  const LmsHoldDraftDtoActionEnum._(String name) : super(name);

  static BuiltSet<LmsHoldDraftDtoActionEnum> get values =>
      _$lmsHoldDraftDtoActionEnumValues;
  static LmsHoldDraftDtoActionEnum valueOf(String name) =>
      _$lmsHoldDraftDtoActionEnumValueOf(name);
}
