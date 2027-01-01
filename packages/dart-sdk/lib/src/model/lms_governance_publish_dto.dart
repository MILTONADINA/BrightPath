//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governance_publish_dto.g.dart';

/// LmsGovernancePublishDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [sourceId]
/// * [sourceVersion]
/// * [action]
/// * [reason]
@BuiltValue()
abstract class LmsGovernancePublishDto
    implements Built<LmsGovernancePublishDto, LmsGovernancePublishDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'sourceId')
  String get sourceId;

  @BuiltValueField(wireName: r'sourceVersion')
  num get sourceVersion;

  @BuiltValueField(wireName: r'action')
  LmsGovernancePublishDtoActionEnum get action;
  // enum actionEnum {  draft,  publish,  withdraw,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LmsGovernancePublishDto._();

  factory LmsGovernancePublishDto(
          [void updates(LmsGovernancePublishDtoBuilder b)]) =
      _$LmsGovernancePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernancePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernancePublishDto> get serializer =>
      _$LmsGovernancePublishDtoSerializer();
}

class _$LmsGovernancePublishDtoSerializer
    implements PrimitiveSerializer<LmsGovernancePublishDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernancePublishDto,
    _$LmsGovernancePublishDto
  ];

  @override
  final String wireName = r'LmsGovernancePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernancePublishDto object, {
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
    yield r'sourceId';
    yield serializers.serialize(
      object.sourceId,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(LmsGovernancePublishDtoActionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernancePublishDto object, {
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
    required LmsGovernancePublishDtoBuilder result,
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
        case r'sourceId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceId = valueDes;
          break;
        case r'sourceVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsGovernancePublishDtoActionEnum),
          ) as LmsGovernancePublishDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGovernancePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernancePublishDtoBuilder();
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

class LmsGovernancePublishDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsGovernancePublishDtoActionEnum draft =
      _$lmsGovernancePublishDtoActionEnum_draft;
  @BuiltValueEnumConst(wireName: r'publish')
  static const LmsGovernancePublishDtoActionEnum publish =
      _$lmsGovernancePublishDtoActionEnum_publish;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const LmsGovernancePublishDtoActionEnum withdraw =
      _$lmsGovernancePublishDtoActionEnum_withdraw;

  static Serializer<LmsGovernancePublishDtoActionEnum> get serializer =>
      _$lmsGovernancePublishDtoActionEnumSerializer;

  const LmsGovernancePublishDtoActionEnum._(String name) : super(name);

  static BuiltSet<LmsGovernancePublishDtoActionEnum> get values =>
      _$lmsGovernancePublishDtoActionEnumValues;
  static LmsGovernancePublishDtoActionEnum valueOf(String name) =>
      _$lmsGovernancePublishDtoActionEnumValueOf(name);
}
