//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_variant_dto.g.dart';

/// LocalePolicyVariantDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [code]
/// * [name]
/// * [version]
/// * [availability] - Unavailable variants answer \"unavailable pending its own schema and acceptance\"
@BuiltValue()
abstract class LocalePolicyVariantDto
    implements Built<LocalePolicyVariantDto, LocalePolicyVariantDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  LocalePolicyVariantDtoKindEnum get kind;
  // enum kindEnum {  curriculum,  calendar,  accreditor,  };

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'version')
  String get version;

  /// Unavailable variants answer \"unavailable pending its own schema and acceptance\"
  @BuiltValueField(wireName: r'availability')
  LocalePolicyVariantDtoAvailabilityEnum get availability;
  // enum availabilityEnum {  available,  unavailable_pending_schema,  };

  LocalePolicyVariantDto._();

  factory LocalePolicyVariantDto([
    void updates(LocalePolicyVariantDtoBuilder b),
  ]) = _$LocalePolicyVariantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyVariantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyVariantDto> get serializer =>
      _$LocalePolicyVariantDtoSerializer();
}

class _$LocalePolicyVariantDtoSerializer
    implements PrimitiveSerializer<LocalePolicyVariantDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyVariantDto,
    _$LocalePolicyVariantDto,
  ];

  @override
  final String wireName = r'LocalePolicyVariantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyVariantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LocalePolicyVariantDtoKindEnum),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType: const FullType(LocalePolicyVariantDtoAvailabilityEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyVariantDto object, {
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
    required LocalePolicyVariantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyVariantDtoKindEnum,
                    ),
                  )
                  as LocalePolicyVariantDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        case r'availability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyVariantDtoAvailabilityEnum,
                    ),
                  )
                  as LocalePolicyVariantDtoAvailabilityEnum;
          result.availability = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyVariantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyVariantDtoBuilder();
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

class LocalePolicyVariantDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'curriculum')
  static const LocalePolicyVariantDtoKindEnum curriculum =
      _$localePolicyVariantDtoKindEnum_curriculum;
  @BuiltValueEnumConst(wireName: r'calendar')
  static const LocalePolicyVariantDtoKindEnum calendar =
      _$localePolicyVariantDtoKindEnum_calendar;
  @BuiltValueEnumConst(wireName: r'accreditor')
  static const LocalePolicyVariantDtoKindEnum accreditor =
      _$localePolicyVariantDtoKindEnum_accreditor;

  static Serializer<LocalePolicyVariantDtoKindEnum> get serializer =>
      _$localePolicyVariantDtoKindEnumSerializer;

  const LocalePolicyVariantDtoKindEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyVariantDtoKindEnum> get values =>
      _$localePolicyVariantDtoKindEnumValues;
  static LocalePolicyVariantDtoKindEnum valueOf(String name) =>
      _$localePolicyVariantDtoKindEnumValueOf(name);
}

class LocalePolicyVariantDtoAvailabilityEnum extends EnumClass {
  /// Unavailable variants answer \"unavailable pending its own schema and acceptance\"
  @BuiltValueEnumConst(wireName: r'available')
  static const LocalePolicyVariantDtoAvailabilityEnum available =
      _$localePolicyVariantDtoAvailabilityEnum_available;

  /// Unavailable variants answer \"unavailable pending its own schema and acceptance\"
  @BuiltValueEnumConst(wireName: r'unavailable_pending_schema')
  static const LocalePolicyVariantDtoAvailabilityEnum unavailablePendingSchema =
      _$localePolicyVariantDtoAvailabilityEnum_unavailablePendingSchema;

  static Serializer<LocalePolicyVariantDtoAvailabilityEnum> get serializer =>
      _$localePolicyVariantDtoAvailabilityEnumSerializer;

  const LocalePolicyVariantDtoAvailabilityEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyVariantDtoAvailabilityEnum> get values =>
      _$localePolicyVariantDtoAvailabilityEnumValues;
  static LocalePolicyVariantDtoAvailabilityEnum valueOf(String name) =>
      _$localePolicyVariantDtoAvailabilityEnumValueOf(name);
}
