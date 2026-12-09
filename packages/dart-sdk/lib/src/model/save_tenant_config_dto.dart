//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_tenant_config_dto.g.dart';

/// SaveTenantConfigDto
///
/// Properties:
/// * [config] - Tenant config object (privacy / localization settings)
@BuiltValue()
abstract class SaveTenantConfigDto
    implements Built<SaveTenantConfigDto, SaveTenantConfigDtoBuilder> {
  /// Tenant config object (privacy / localization settings)
  @BuiltValueField(wireName: r'config')
  BuiltMap<String, JsonObject?> get config;

  SaveTenantConfigDto._();

  factory SaveTenantConfigDto([void updates(SaveTenantConfigDtoBuilder b)]) =
      _$SaveTenantConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveTenantConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveTenantConfigDto> get serializer =>
      _$SaveTenantConfigDtoSerializer();
}

class _$SaveTenantConfigDtoSerializer
    implements PrimitiveSerializer<SaveTenantConfigDto> {
  @override
  final Iterable<Type> types = const [
    SaveTenantConfigDto,
    _$SaveTenantConfigDto,
  ];

  @override
  final String wireName = r'SaveTenantConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveTenantConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'config';
    yield serializers.serialize(
      object.config,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveTenantConfigDto object, {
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
    required SaveTenantConfigDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'config':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.config.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveTenantConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveTenantConfigDtoBuilder();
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
