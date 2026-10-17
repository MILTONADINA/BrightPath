//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/wl_error_meta_dto.dart';
import 'package:brightpath_api/src/model/wl_error_body_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'wl_error_envelope_dto.g.dart';

/// WlErrorEnvelopeDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [error]
/// * [meta]
@BuiltValue()
abstract class WlErrorEnvelopeDto
    implements Built<WlErrorEnvelopeDto, WlErrorEnvelopeDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  JsonObject? get data;

  @BuiltValueField(wireName: r'error')
  WlErrorBodyDto get error;

  @BuiltValueField(wireName: r'meta')
  WlErrorMetaDto get meta;

  WlErrorEnvelopeDto._();

  factory WlErrorEnvelopeDto([void updates(WlErrorEnvelopeDtoBuilder b)]) =
      _$WlErrorEnvelopeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WlErrorEnvelopeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WlErrorEnvelopeDto> get serializer =>
      _$WlErrorEnvelopeDtoSerializer();
}

class _$WlErrorEnvelopeDtoSerializer
    implements PrimitiveSerializer<WlErrorEnvelopeDto> {
  @override
  final Iterable<Type> types = const [WlErrorEnvelopeDto, _$WlErrorEnvelopeDto];

  @override
  final String wireName = r'WlErrorEnvelopeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WlErrorEnvelopeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield object.data == null
        ? null
        : serializers.serialize(
            object.data,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'error';
    yield serializers.serialize(
      object.error,
      specifiedType: const FullType(WlErrorBodyDto),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(WlErrorMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WlErrorEnvelopeDto object, {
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
    required WlErrorEnvelopeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.data = valueDes;
          break;
        case r'error':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(WlErrorBodyDto),
          ) as WlErrorBodyDto;
          result.error.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(WlErrorMetaDto),
          ) as WlErrorMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WlErrorEnvelopeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WlErrorEnvelopeDtoBuilder();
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
