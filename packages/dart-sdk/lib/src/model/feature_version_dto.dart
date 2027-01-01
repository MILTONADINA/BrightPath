//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature_version_dto.g.dart';

/// FeatureVersionDto
///
/// Properties:
/// * [id] - The draft row
/// * [key]
/// * [version]
/// * [action]
/// * [name]
/// * [description]
/// * [kind]
/// * [priceMinor]
/// * [currency]
/// * [latest]
/// * [reason]
/// * [draftedBy]
/// * [draftedAt]
/// * [publishedBy]
/// * [publishedAt]
@BuiltValue()
abstract class FeatureVersionDto
    implements Built<FeatureVersionDto, FeatureVersionDtoBuilder> {
  /// The draft row
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'action')
  FeatureVersionDtoActionEnum get action;
  // enum actionEnum {  OFFER,  RETIRE,  };

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'price_minor')
  String? get priceMinor;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'latest')
  bool get latest;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'drafted_at')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  FeatureVersionDto._();

  factory FeatureVersionDto([void updates(FeatureVersionDtoBuilder b)]) =
      _$FeatureVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeatureVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeatureVersionDto> get serializer =>
      _$FeatureVersionDtoSerializer();
}

class _$FeatureVersionDtoSerializer
    implements PrimitiveSerializer<FeatureVersionDto> {
  @override
  final Iterable<Type> types = const [FeatureVersionDto, _$FeatureVersionDto];

  @override
  final String wireName = r'FeatureVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeatureVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(FeatureVersionDtoActionEnum),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'price_minor';
    yield object.priceMinor == null
        ? null
        : serializers.serialize(
            object.priceMinor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'latest';
    yield serializers.serialize(
      object.latest,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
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
    yield r'published_by';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeatureVersionDto object, {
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
    required FeatureVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.key = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FeatureVersionDtoActionEnum),
          ) as FeatureVersionDtoActionEnum;
          result.action = valueDes;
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.priceMinor = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'latest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.latest = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeatureVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeatureVersionDtoBuilder();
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

class FeatureVersionDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OFFER')
  static const FeatureVersionDtoActionEnum OFFER =
      _$featureVersionDtoActionEnum_OFFER;
  @BuiltValueEnumConst(wireName: r'RETIRE')
  static const FeatureVersionDtoActionEnum RETIRE =
      _$featureVersionDtoActionEnum_RETIRE;

  static Serializer<FeatureVersionDtoActionEnum> get serializer =>
      _$featureVersionDtoActionEnumSerializer;

  const FeatureVersionDtoActionEnum._(String name) : super(name);

  static BuiltSet<FeatureVersionDtoActionEnum> get values =>
      _$featureVersionDtoActionEnumValues;
  static FeatureVersionDtoActionEnum valueOf(String name) =>
      _$featureVersionDtoActionEnumValueOf(name);
}
