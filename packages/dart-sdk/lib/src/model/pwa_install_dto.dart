//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pwa_install_dto.g.dart';

/// PwaInstallDto
///
/// Properties:
/// * [deviceInfo]
/// * [installSource]
@BuiltValue()
abstract class PwaInstallDto
    implements Built<PwaInstallDto, PwaInstallDtoBuilder> {
  @BuiltValueField(wireName: r'device_info')
  JsonObject? get deviceInfo;

  @BuiltValueField(wireName: r'install_source')
  PwaInstallDtoInstallSourceEnum? get installSource;
  // enum installSourceEnum {  browser,  store,  };

  PwaInstallDto._();

  factory PwaInstallDto([void updates(PwaInstallDtoBuilder b)]) =
      _$PwaInstallDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PwaInstallDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PwaInstallDto> get serializer =>
      _$PwaInstallDtoSerializer();
}

class _$PwaInstallDtoSerializer implements PrimitiveSerializer<PwaInstallDto> {
  @override
  final Iterable<Type> types = const [PwaInstallDto, _$PwaInstallDto];

  @override
  final String wireName = r'PwaInstallDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PwaInstallDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.deviceInfo != null) {
      yield r'device_info';
      yield serializers.serialize(
        object.deviceInfo,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.installSource != null) {
      yield r'install_source';
      yield serializers.serialize(
        object.installSource,
        specifiedType: const FullType(PwaInstallDtoInstallSourceEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PwaInstallDto object, {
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
    required PwaInstallDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'device_info':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.deviceInfo = valueDes;
          break;
        case r'install_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PwaInstallDtoInstallSourceEnum,
                    ),
                  )
                  as PwaInstallDtoInstallSourceEnum;
          result.installSource = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PwaInstallDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PwaInstallDtoBuilder();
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

class PwaInstallDtoInstallSourceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'browser')
  static const PwaInstallDtoInstallSourceEnum browser =
      _$pwaInstallDtoInstallSourceEnum_browser;
  @BuiltValueEnumConst(wireName: r'store')
  static const PwaInstallDtoInstallSourceEnum store =
      _$pwaInstallDtoInstallSourceEnum_store;

  static Serializer<PwaInstallDtoInstallSourceEnum> get serializer =>
      _$pwaInstallDtoInstallSourceEnumSerializer;

  const PwaInstallDtoInstallSourceEnum._(String name) : super(name);

  static BuiltSet<PwaInstallDtoInstallSourceEnum> get values =>
      _$pwaInstallDtoInstallSourceEnumValues;
  static PwaInstallDtoInstallSourceEnum valueOf(String name) =>
      _$pwaInstallDtoInstallSourceEnumValueOf(name);
}
