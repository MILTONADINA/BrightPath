//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature_draft_dto.g.dart';

/// FeatureDraftDto
///
/// Properties:
/// * [intentId]
/// * [action]
/// * [key]
/// * [name] - Required to offer; a retirement keeps the published one
/// * [description]
/// * [kind]
/// * [priceMinor] - Integer in the currency's own smallest unit
/// * [currency]
/// * [reason]
@BuiltValue()
abstract class FeatureDraftDto
    implements Built<FeatureDraftDto, FeatureDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action')
  FeatureDraftDtoActionEnum get action;
  // enum actionEnum {  OFFER,  RETIRE,  };

  @BuiltValueField(wireName: r'key')
  String get key;

  /// Required to offer; a retirement keeps the published one
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'kind')
  String? get kind;

  /// Integer in the currency's own smallest unit
  @BuiltValueField(wireName: r'price_minor')
  String? get priceMinor;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  FeatureDraftDto._();

  factory FeatureDraftDto([void updates(FeatureDraftDtoBuilder b)]) =
      _$FeatureDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeatureDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeatureDraftDto> get serializer =>
      _$FeatureDraftDtoSerializer();
}

class _$FeatureDraftDtoSerializer
    implements PrimitiveSerializer<FeatureDraftDto> {
  @override
  final Iterable<Type> types = const [FeatureDraftDto, _$FeatureDraftDto];

  @override
  final String wireName = r'FeatureDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeatureDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(FeatureDraftDtoActionEnum),
    );
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.kind != null) {
      yield r'kind';
      yield serializers.serialize(
        object.kind,
        specifiedType: const FullType(String),
      );
    }
    if (object.priceMinor != null) {
      yield r'price_minor';
      yield serializers.serialize(
        object.priceMinor,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeatureDraftDto object, {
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
    required FeatureDraftDtoBuilder result,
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
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FeatureDraftDtoActionEnum),
          ) as FeatureDraftDtoActionEnum;
          result.action = valueDes;
          break;
        case r'key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.key = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.kind = valueDes;
          break;
        case r'price_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.priceMinor = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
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
  FeatureDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeatureDraftDtoBuilder();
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

class FeatureDraftDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OFFER')
  static const FeatureDraftDtoActionEnum OFFER =
      _$featureDraftDtoActionEnum_OFFER;
  @BuiltValueEnumConst(wireName: r'RETIRE')
  static const FeatureDraftDtoActionEnum RETIRE =
      _$featureDraftDtoActionEnum_RETIRE;

  static Serializer<FeatureDraftDtoActionEnum> get serializer =>
      _$featureDraftDtoActionEnumSerializer;

  const FeatureDraftDtoActionEnum._(String name) : super(name);

  static BuiltSet<FeatureDraftDtoActionEnum> get values =>
      _$featureDraftDtoActionEnumValues;
  static FeatureDraftDtoActionEnum valueOf(String name) =>
      _$featureDraftDtoActionEnumValueOf(name);
}
