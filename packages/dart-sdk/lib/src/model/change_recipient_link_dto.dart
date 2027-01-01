//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'change_recipient_link_dto.g.dart';

/// ChangeRecipientLinkDto
///
/// Properties:
/// * [organizationId] - The acting school; it narrows what may be changed
/// * [intentId] - Idempotency key for this change (FR-026)
/// * [baseVersion] - Version the caller last read (compare-and-set)
/// * [action]
/// * [reason] - Why the link is changed
/// * [effectiveTo] - Required for narrow; the new end of the interval
@BuiltValue()
abstract class ChangeRecipientLinkDto
    implements Built<ChangeRecipientLinkDto, ChangeRecipientLinkDtoBuilder> {
  /// The acting school; it narrows what may be changed
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Idempotency key for this change (FR-026)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'action')
  ChangeRecipientLinkDtoActionEnum get action;
  // enum actionEnum {  dispute,  narrow,  revoke,  };

  /// Why the link is changed
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Required for narrow; the new end of the interval
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  ChangeRecipientLinkDto._();

  factory ChangeRecipientLinkDto(
          [void updates(ChangeRecipientLinkDtoBuilder b)]) =
      _$ChangeRecipientLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ChangeRecipientLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ChangeRecipientLinkDto> get serializer =>
      _$ChangeRecipientLinkDtoSerializer();
}

class _$ChangeRecipientLinkDtoSerializer
    implements PrimitiveSerializer<ChangeRecipientLinkDto> {
  @override
  final Iterable<Type> types = const [
    ChangeRecipientLinkDto,
    _$ChangeRecipientLinkDto
  ];

  @override
  final String wireName = r'ChangeRecipientLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ChangeRecipientLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(ChangeRecipientLinkDtoActionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    ChangeRecipientLinkDto object, {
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
    required ChangeRecipientLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ChangeRecipientLinkDtoActionEnum),
          ) as ChangeRecipientLinkDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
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
  ChangeRecipientLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ChangeRecipientLinkDtoBuilder();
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

class ChangeRecipientLinkDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'dispute')
  static const ChangeRecipientLinkDtoActionEnum dispute =
      _$changeRecipientLinkDtoActionEnum_dispute;
  @BuiltValueEnumConst(wireName: r'narrow')
  static const ChangeRecipientLinkDtoActionEnum narrow =
      _$changeRecipientLinkDtoActionEnum_narrow;
  @BuiltValueEnumConst(wireName: r'revoke')
  static const ChangeRecipientLinkDtoActionEnum revoke =
      _$changeRecipientLinkDtoActionEnum_revoke;

  static Serializer<ChangeRecipientLinkDtoActionEnum> get serializer =>
      _$changeRecipientLinkDtoActionEnumSerializer;

  const ChangeRecipientLinkDtoActionEnum._(String name) : super(name);

  static BuiltSet<ChangeRecipientLinkDtoActionEnum> get values =>
      _$changeRecipientLinkDtoActionEnumValues;
  static ChangeRecipientLinkDtoActionEnum valueOf(String name) =>
      _$changeRecipientLinkDtoActionEnumValueOf(name);
}
