//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_tenant_dto.g.dart';

/// CreateTenantDto
///
/// Properties:
/// * [name] - Tenant name
/// * [type] - Tenant type
/// * [institutionLevel] - Institution level (mapped to type when type omitted)
/// * [slug] - URL slug (derived from name if omitted)
/// * [countryCode] - ISO country code
/// * [currency] - Currency code
/// * [tier] - Subscription tier
/// * [subdomain] - Subdomain
/// * [customDomain] - Custom domain
/// * [active] - Active flag
@BuiltValue()
abstract class CreateTenantDto
    implements Built<CreateTenantDto, CreateTenantDtoBuilder> {
  /// Tenant name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Tenant type
  @BuiltValueField(wireName: r'type')
  String? get type;

  /// Institution level (mapped to type when type omitted)
  @BuiltValueField(wireName: r'institution_level')
  String? get institutionLevel;

  /// URL slug (derived from name if omitted)
  @BuiltValueField(wireName: r'slug')
  String? get slug;

  /// ISO country code
  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  /// Currency code
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Subscription tier
  @BuiltValueField(wireName: r'tier')
  String? get tier;

  /// Subdomain
  @BuiltValueField(wireName: r'subdomain')
  String? get subdomain;

  /// Custom domain
  @BuiltValueField(wireName: r'custom_domain')
  String? get customDomain;

  /// Active flag
  @BuiltValueField(wireName: r'active')
  bool? get active;

  CreateTenantDto._();

  factory CreateTenantDto([void updates(CreateTenantDtoBuilder b)]) =
      _$CreateTenantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTenantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTenantDto> get serializer =>
      _$CreateTenantDtoSerializer();
}

class _$CreateTenantDtoSerializer
    implements PrimitiveSerializer<CreateTenantDto> {
  @override
  final Iterable<Type> types = const [CreateTenantDto, _$CreateTenantDto];

  @override
  final String wireName = r'CreateTenantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(String),
      );
    }
    if (object.institutionLevel != null) {
      yield r'institution_level';
      yield serializers.serialize(
        object.institutionLevel,
        specifiedType: const FullType(String),
      );
    }
    if (object.slug != null) {
      yield r'slug';
      yield serializers.serialize(
        object.slug,
        specifiedType: const FullType(String),
      );
    }
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.tier != null) {
      yield r'tier';
      yield serializers.serialize(
        object.tier,
        specifiedType: const FullType(String),
      );
    }
    if (object.subdomain != null) {
      yield r'subdomain';
      yield serializers.serialize(
        object.subdomain,
        specifiedType: const FullType(String),
      );
    }
    if (object.customDomain != null) {
      yield r'custom_domain';
      yield serializers.serialize(
        object.customDomain,
        specifiedType: const FullType(String),
      );
    }
    if (object.active != null) {
      yield r'active';
      yield serializers.serialize(
        object.active,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateTenantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'institution_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.institutionLevel = valueDes;
          break;
        case r'slug':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.slug = valueDes;
          break;
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'tier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tier = valueDes;
          break;
        case r'subdomain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subdomain = valueDes;
          break;
        case r'custom_domain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.customDomain = valueDes;
          break;
        case r'active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.active = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTenantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTenantDtoBuilder();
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
