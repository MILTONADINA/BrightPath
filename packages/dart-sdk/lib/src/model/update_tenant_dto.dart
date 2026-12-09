//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_tenant_dto.g.dart';

/// UpdateTenantDto
///
/// Properties:
/// * [name] - Tenant name
/// * [countryCode] - ISO country code
@BuiltValue()
abstract class UpdateTenantDto
    implements Built<UpdateTenantDto, UpdateTenantDtoBuilder> {
  /// Tenant name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// ISO country code
  @BuiltValueField(wireName: r'country_code')
  String? get countryCode;

  UpdateTenantDto._();

  factory UpdateTenantDto([void updates(UpdateTenantDtoBuilder b)]) =
      _$UpdateTenantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTenantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTenantDto> get serializer =>
      _$UpdateTenantDtoSerializer();
}

class _$UpdateTenantDtoSerializer
    implements PrimitiveSerializer<UpdateTenantDto> {
  @override
  final Iterable<Type> types = const [UpdateTenantDto, _$UpdateTenantDto];

  @override
  final String wireName = r'UpdateTenantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.countryCode != null) {
      yield r'country_code';
      yield serializers.serialize(
        object.countryCode,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTenantDto object, {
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
    required UpdateTenantDtoBuilder result,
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
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateTenantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTenantDtoBuilder();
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
